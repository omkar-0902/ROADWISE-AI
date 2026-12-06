import mimetypes
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.api.deps import bearer_scheme, get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.services.signed_urls import verify_upload_signature


router = APIRouter(tags=["files"])


def _serve_org_file(
    *,
    org_id: str,
    filename: str,
    exp: Optional[int],
    sig: Optional[str],
    credentials: Optional[HTTPAuthorizationCredentials],
    db: Session,
) -> FileResponse:
    if not filename or Path(filename).name != filename:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    if exp is not None or sig is not None:
        if exp is None or not sig:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Incomplete signed image URL.")
        ok, err = verify_upload_signature(org_id, filename, exp, sig)
        if not ok:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=err)
        if credentials is not None and credentials.credentials:
            user = get_current_user(credentials=credentials, db=db)
            if user.org_id != org_id:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    else:
        user = get_current_user(credentials=credentials, db=db)
        if user.org_id != org_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    org_dir = (get_settings().upload_path / org_id).resolve()
    target = (org_dir / filename).resolve()
    if not str(target).startswith(str(org_dir)) or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    media_type, _ = mimetypes.guess_type(str(target))
    return FileResponse(path=str(target), media_type=media_type or "application/octet-stream")


@router.get("/uploads/{org_id}/{filename}")
def get_uploaded_file_root(
    org_id: str,
    filename: str,
    exp: Optional[int] = Query(default=None),
    sig: Optional[str] = Query(default=None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    """
    Serve uploaded or annotated images scoped to `org_id`.
    Supports either `Authorization: Bearer <token>` or short-lived HMAC-signed `?exp=...&sig=...`.
    """
    return _serve_org_file(
        org_id=org_id,
        filename=filename,
        exp=exp,
        sig=sig,
        credentials=credentials,
        db=db,
    )


@router.get("/api/v1/uploads/{org_id}/{filename}")
def get_uploaded_file_v1(
    org_id: str,
    filename: str,
    exp: Optional[int] = Query(default=None),
    sig: Optional[str] = Query(default=None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    """Versioned alias for org-scoped uploaded and annotated image retrieval."""
    return _serve_org_file(
        org_id=org_id,
        filename=filename,
        exp=exp,
        sig=sig,
        credentials=credentials,
        db=db,
    )
