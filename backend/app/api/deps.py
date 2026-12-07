from datetime import datetime, timezone
from typing import Callable, Type, TypeVar

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import Permission, has_permission
from app.core.security import decode_access_token
from app.models.domain import User


bearer_scheme = HTTPBearer(auto_error=False)
ModelT = TypeVar("ModelT")


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    org_id = payload.get("org_id")
    if not user_id or not org_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = (
        db.query(User)
        .filter(User.id == user_id, User.org_id == org_id)
        .first()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is {user.status}. Contact your organisation administrator.",
        )

    user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    return user


def require_permission(*permissions: Permission) -> Callable[[User], User]:
    """Require the authenticated user to hold at least one of the specified permissions."""

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if any(has_permission(current_user.role, perm) for perm in permissions):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to perform this action.",
        )

    return _checker


def get_org_record_or_404(
    db: Session,
    model: Type[ModelT],
    record_id: str,
    org_id: str,
    label: str = "Record",
) -> ModelT:
    """
    Fetch a record strictly scoped to `org_id`.
    Returns 404 for both missing records and cross-org records to avoid leaking existence.
    """
    record = (
        db.query(model)
        .filter(getattr(model, "id") == record_id, getattr(model, "org_id") == org_id)
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{label} not found.",
        )
    return record
