from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Optional

from app.core.rbac import Role


INSPECTION_STATUSES: tuple[str, ...] = (
    "New",
    "Under Review",
    "Assigned",
    "In Progress",
    "Awaiting Verification",
    "Verified",
    "Needs Rework",
    "Reopened",
)

VERIFICATION_OUTCOMES: tuple[str, ...] = (
    "Verified",
    "Needs Rework",
    "Unable to Confirm",
)


@dataclass(frozen=True)
class TransitionRule:
    from_status: str
    to_status: str
    allowed_roles: frozenset[str]
    requires_reason: bool = False
    label: str = ""


_REVIEWER_ROLES = frozenset({Role.OWNER.value, Role.ADMIN.value, Role.OPERATIONS_MANAGER.value})
_CREW_ROLES = frozenset({Role.MAINTENANCE_CREW.value})
_VERIFIER_ROLES = frozenset({Role.VERIFICATION_OFFICER.value})


STATUS_TRANSITIONS: tuple[TransitionRule, ...] = (
    TransitionRule("New", "Under Review", _REVIEWER_ROLES, False, "Start review"),
    TransitionRule("Under Review", "Assigned", _REVIEWER_ROLES, False, "Assign repair"),
    TransitionRule("Assigned", "In Progress", _CREW_ROLES, False, "Start repair work"),
    TransitionRule("In Progress", "Awaiting Verification", _CREW_ROLES, False, "Submit for verification"),
    TransitionRule("Awaiting Verification", "Verified", _VERIFIER_ROLES, True, "Mark Verified"),
    TransitionRule("Awaiting Verification", "Needs Rework", _VERIFIER_ROLES, True, "Mark Needs Rework"),
    TransitionRule("Needs Rework", "In Progress", _CREW_ROLES, False, "Resume repair work"),
    TransitionRule("Verified", "Reopened", _REVIEWER_ROLES, True, "Reopen job"),
    TransitionRule("Reopened", "Assigned", _REVIEWER_ROLES, False, "Reassign repair"),
)


@dataclass(frozen=True)
class TransitionContext:
    role: str
    reason: Optional[str] = None
    confirmed_detections_count: Optional[int] = None
    road_responsibility: Optional[str] = None
    crew_id: Optional[str] = None
    due_date: Optional[str] = None
    after_photo_count: Optional[int] = None


@dataclass(frozen=True)
class TransitionValidationResult:
    allowed: bool
    error: Optional[str] = None


def find_transition_rule(from_status: str, to_status: str) -> Optional[TransitionRule]:
    for rule in STATUS_TRANSITIONS:
        if rule.from_status == from_status and rule.to_status == to_status:
            return rule
    return None


def validate_transition(
    from_status: str,
    to_status: str,
    ctx: TransitionContext,
) -> TransitionValidationResult:
    rule = find_transition_rule(from_status, to_status)
    if rule is None:
        return TransitionValidationResult(
            allowed=False,
            error=f'Status transition from "{from_status}" to "{to_status}" is not permitted.',
        )

    if ctx.role not in rule.allowed_roles:
        return TransitionValidationResult(
            allowed=False,
            error=f'Role "{ctx.role}" does not have permission to move a record from "{from_status}" to "{to_status}".',
        )

    if rule.requires_reason and (not ctx.reason or len(ctx.reason.strip()) < 3):
        return TransitionValidationResult(
            allowed=False,
            error=f'A reason (at least 3 characters) is required when moving to "{to_status}".',
        )

    if to_status == "Assigned":
        if ctx.road_responsibility not in ("client_owned", "contract"):
            return TransitionValidationResult(
                allowed=False,
                error="External authority / action required — only client-owned or under-contract roads can be assigned repair tasks.",
            )
        if ctx.confirmed_detections_count is not None and ctx.confirmed_detections_count < 1:
            return TransitionValidationResult(
                allowed=False,
                error="At least one confirmed detection is required before assigning a repair.",
            )
        if not ctx.crew_id:
            return TransitionValidationResult(
                allowed=False,
                error="A maintenance crew must be selected.",
            )
        if not ctx.due_date:
            return TransitionValidationResult(
                allowed=False,
                error="A due date must be specified.",
            )

    if to_status == "Awaiting Verification":
        if ctx.after_photo_count is not None and ctx.after_photo_count < 1:
            return TransitionValidationResult(
                allowed=False,
                error="At least one after-repair photo is required before submitting for verification.",
            )

    return TransitionValidationResult(allowed=True)


def is_inspection_overdue(
    status: str,
    due_date: Optional[str],
    now: Optional[datetime] = None,
) -> bool:
    if not due_date:
        return False
    if status not in ("Assigned", "In Progress", "Needs Rework"):
        return False
    try:
        parsed_date = date.fromisoformat(due_date[:10])
    except ValueError:
        return False
    current = now or datetime.now(timezone.utc)
    due_end = datetime(parsed_date.year, parsed_date.month, parsed_date.day, 23, 59, 59, tzinfo=timezone.utc)
    return current > due_end
