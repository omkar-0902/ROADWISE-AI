import hashlib
import hmac
import time
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

from app.core.config import get_settings


def _extract_upload_parts(raw_url: str) -> Optional[tuple[str, str]]:
    """
    If `raw_url` points to a backend-stored upload (`/uploads/{org_id}/{filename}` or
    `/api/v1/uploads/{org_id}/{filename}`), return `(org_id, filename)`.
    Frontend-static paths like `/images/road/...` return None.
    """
    if not raw_url:
        return None
    parsed = urlparse(raw_url)
    path = parsed.path
    for prefix in ("/api/v1/uploads/", "/uploads/"):
        if path.startswith(prefix):
            rest = path[len(prefix) :]
            parts = rest.split("/")
            if len(parts) == 2 and parts[0] and parts[1] and Path(parts[1]).name == parts[1]:
                return parts[0], parts[1]
    return None


def strip_upload_signature(raw_url: str) -> str:
    """Strip transient query signature from backend upload URLs before storing in DB."""
    parts = _extract_upload_parts(raw_url)
    if parts is None:
        return raw_url
    org_id, filename = parts
    return f"/uploads/{org_id}/{filename}"


def compute_upload_signature(org_id: str, filename: str, exp: int) -> str:
    settings = get_settings()
    message = f"{org_id}:{filename}:{exp}".encode("utf-8")
    key = settings.secret_key.encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_upload_signature(org_id: str, filename: str, exp: int, sig: str) -> tuple[bool, str]:
    if exp < int(time.time()):
        return False, "Signed image URL has expired."
    expected = compute_upload_signature(org_id, filename, exp)
    if not hmac.compare_digest(sig, expected):
        return False, "Invalid signed image URL."
    return True, ""


def sign_image_url(raw_url: Optional[str], org_id: str, ttl_seconds: Optional[int] = None) -> Optional[str]:
    """
    Sign backend-stored `/uploads/{org_id}/{filename}` URLs for short-lived `<img src>` use
    without an Authorization header. Leaves frontend-static paths (e.g. `/images/...`) unchanged.
    """
    if raw_url is None:
        return None
    parts = _extract_upload_parts(raw_url)
    if parts is None:
        return raw_url

    url_org_id, filename = parts
    if url_org_id != org_id:
        return raw_url

    settings = get_settings()
    ttl = ttl_seconds if ttl_seconds is not None else settings.signed_url_ttl_seconds
    exp = int(time.time()) + ttl
    sig = compute_upload_signature(org_id, filename, exp)
    return f"/uploads/{org_id}/{filename}?exp={exp}&sig={sig}"


def sign_image_urls(urls: list[str], org_id: str, ttl_seconds: Optional[int] = None) -> list[str]:
    return [sign_image_url(u, org_id, ttl_seconds=ttl_seconds) or u for u in urls]
