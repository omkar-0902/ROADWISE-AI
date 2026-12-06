import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.models.domain import User


router = APIRouter(tags=["files"])


def _serve_org_file(org_id: str, filename: str, current_user: User) -> FileResponse:
    # Strict multi-tenant isolation: cross-org file access returns 404
    if org_id != current_user.org_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    if not filename or Path(filename).name != filename:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    org_dir = (get_settings().upload_path / current_user.org_id).resolve()
    target = (org_dir / filename).resolve()
    if not str(target).startswith(str(org_dir)) or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    media_type, _ = mimetypes.guess_type(str(target))
    return FileResponse(path=str(target), media_type=media_type or "application/octet-stream")


@router.get("/uploads/{org_id}/{filename}")
def get_uploaded_file_root(
    org_id: str,
    filename: str,
    current_user: User = Depends(get_current_user),
):
    """Serve uploaded or annotated images strictly scoped to the authenticated user's org_id."""
    return _serve_org_file(org_id, filename, current_user)


@router.get("/api/v1/uploads/{org_id}/{filename}")
def get_uploaded_file_v1(
    org_id: str,
    filename: str,
    current_user: User = Depends(get_current_user),
):
    """Versioned alias for org-scoped uploaded and annotated image retrieval."""
    return _serve_org_file(org_id, filename, current_user)
