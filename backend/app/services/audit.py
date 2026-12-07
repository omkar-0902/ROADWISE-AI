from typing import Optional

from sqlalchemy.orm import Session

from app.models.domain import ActivityEvent, Notification, User


def log_activity(
    *,
    db: Session,
    org_id: str,
    entity_type: str,
    entity_id: str,
    actor: User,
    action: str,
    summary: str,
    from_status: Optional[str] = None,
    to_status: Optional[str] = None,
    reason: Optional[str] = None,
    is_sample: bool = False,
) -> ActivityEvent:
    event = ActivityEvent(
        org_id=org_id,
        entity_type=entity_type,
        entity_id=entity_id,
        actor_id=actor.id,
        actor_name=actor.name,
        actor_role=actor.role,
        action=action,
        from_status=from_status,
        to_status=to_status,
        reason=reason,
        summary=summary,
        is_sample=is_sample,
    )
    db.add(event)
    db.flush()
    return event


def create_notification(
    *,
    db: Session,
    org_id: str,
    title: str,
    body: str,
    entity_url: str,
    recipient_role: Optional[str] = None,
    recipient_user_id: Optional[str] = None,
    is_sample: bool = False,
) -> Notification:
    notification = Notification(
        org_id=org_id,
        recipient_role=recipient_role,
        recipient_user_id=recipient_user_id,
        title=title,
        body=body,
        entity_url=entity_url,
        read=False,
        is_sample=is_sample,
    )
    db.add(notification)
    db.flush()
    return notification
