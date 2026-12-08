from enum import StrEnum
from typing import FrozenSet


class Role(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    OPERATIONS_MANAGER = "operations_manager"
    FIELD_INSPECTOR = "field_inspector"
    MAINTENANCE_CREW = "maintenance_crew"
    VERIFICATION_OFFICER = "verification_officer"


ALL_ROLES: tuple[Role, ...] = tuple(Role)


class Permission(StrEnum):
    ORG_VIEW_DASHBOARD = "org.view_dashboard"
    ORG_EDIT_PROFILE = "org.edit_profile"
    ACTIVITY_VIEW_ORG = "activity.view_org"

    TEAM_VIEW = "team.view"
    TEAM_MANAGE_MEMBERS = "team.manage_members"
    TEAM_MANAGE_ADMINS = "team.manage_admins"
    TEAM_MANAGE_CREWS = "team.manage_crews"

    ROADS_VIEW = "roads.view"
    ROADS_MANAGE = "roads.manage"

    INSPECTION_CREATE = "inspection.create"
    INSPECTION_ASSIGN = "inspection.assign"
    INSPECTION_VIEW_ALL = "inspection.view_all"
    INSPECTION_VIEW_SCOPED = "inspection.view_scoped"
    INSPECTION_START_REVIEW = "inspection.start_review"

    DETECTION_RUN = "detection.run"
    DETECTION_REVIEW = "detection.review"

    SEVERITY_SET = "severity.set"
    SEVERITY_CONFIRM = "severity.confirm"
    PRIORITY_VIEW = "priority.view"
    PRIORITY_ADJUST_INPUTS = "priority.adjust_inputs"

    REPAIR_ASSIGN = "repair.assign"
    REPAIR_REASSIGN = "repair.reassign"
    REPAIR_VIEW_ALL = "repair.view_all"
    REPAIR_VIEW_ASSIGNED = "repair.view_assigned"
    REPAIR_UPDATE_PROGRESS = "repair.update_progress"
    REPAIR_REOPEN = "repair.reopen"

    VERIFICATION_VIEW_QUEUE = "verification.view_queue"
    VERIFICATION_DECIDE = "verification.decide"

    RECURRENCE_VIEW = "recurrence.view"
    RECURRENCE_REVIEW = "recurrence.review"

    ANALYTICS_VIEW = "analytics.view"
    REPORTS_EXPORT = "reports.export"

    SETTINGS_ACCOUNT = "settings.account"
    SETTINGS_ORG = "settings.org"


_OPERATIONS_PERMS: FrozenSet[Permission] = frozenset(
    {
        Permission.ORG_VIEW_DASHBOARD,
        Permission.ACTIVITY_VIEW_ORG,
        Permission.TEAM_VIEW,
        Permission.TEAM_MANAGE_CREWS,
        Permission.ROADS_VIEW,
        Permission.ROADS_MANAGE,
        Permission.INSPECTION_ASSIGN,
        Permission.INSPECTION_VIEW_ALL,
        Permission.INSPECTION_VIEW_SCOPED,
        Permission.INSPECTION_START_REVIEW,
        Permission.DETECTION_RUN,
        Permission.DETECTION_REVIEW,
        Permission.SEVERITY_SET,
        Permission.SEVERITY_CONFIRM,
        Permission.PRIORITY_VIEW,
        Permission.PRIORITY_ADJUST_INPUTS,
        Permission.REPAIR_ASSIGN,
        Permission.REPAIR_REASSIGN,
        Permission.REPAIR_VIEW_ALL,
        Permission.REPAIR_REOPEN,
        Permission.VERIFICATION_VIEW_QUEUE,
        Permission.RECURRENCE_VIEW,
        Permission.RECURRENCE_REVIEW,
        Permission.ANALYTICS_VIEW,
        Permission.REPORTS_EXPORT,
        Permission.SETTINGS_ACCOUNT,
    }
)

_ADMIN_PERMS: FrozenSet[Permission] = _OPERATIONS_PERMS | frozenset(
    {
        Permission.ORG_EDIT_PROFILE,
        Permission.TEAM_MANAGE_MEMBERS,
        Permission.SETTINGS_ORG,
    }
)

_OWNER_PERMS: FrozenSet[Permission] = _ADMIN_PERMS | frozenset(
    {
        Permission.TEAM_MANAGE_ADMINS,
    }
)

ROLE_PERMISSIONS: dict[Role, FrozenSet[Permission]] = {
    Role.OWNER: _OWNER_PERMS,
    Role.ADMIN: _ADMIN_PERMS,
    Role.OPERATIONS_MANAGER: _OPERATIONS_PERMS,
    Role.FIELD_INSPECTOR: frozenset(
        {
            Permission.ROADS_VIEW,
            Permission.INSPECTION_CREATE,
            Permission.INSPECTION_VIEW_SCOPED,
            Permission.DETECTION_RUN,
            Permission.DETECTION_REVIEW,
            Permission.SEVERITY_SET,
            Permission.PRIORITY_VIEW,
            Permission.RECURRENCE_VIEW,
            Permission.SETTINGS_ACCOUNT,
        }
    ),
    Role.MAINTENANCE_CREW: frozenset(
        {
            Permission.ROADS_VIEW,
            Permission.INSPECTION_CREATE,
            Permission.INSPECTION_VIEW_SCOPED,
            Permission.PRIORITY_VIEW,
            Permission.REPAIR_VIEW_ASSIGNED,
            Permission.REPAIR_UPDATE_PROGRESS,
            Permission.RECURRENCE_VIEW,
            Permission.SETTINGS_ACCOUNT,
        }
    ),
    Role.VERIFICATION_OFFICER: frozenset(
        {
            Permission.ROADS_VIEW,
            Permission.INSPECTION_VIEW_SCOPED,
            Permission.PRIORITY_VIEW,
            Permission.REPAIR_VIEW_ALL,
            Permission.VERIFICATION_VIEW_QUEUE,
            Permission.VERIFICATION_DECIDE,
            Permission.RECURRENCE_VIEW,
            Permission.SETTINGS_ACCOUNT,
        }
    ),
}


def has_permission(role: Role | str, permission: Permission) -> bool:
    try:
        role_enum = role if isinstance(role, Role) else Role(role)
    except ValueError:
        return False
    return permission in ROLE_PERMISSIONS.get(role_enum, frozenset())
