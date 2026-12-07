"""four_role_rbac_migration

Revision ID: a1b2c3d4e5f6
Revises: 89ad12f3c586
Create Date: 2026-12-08 00:50:00.000000

Safely migrates legacy six-role accounts/invitations/notifications
('maintenance_crew' -> 'field_inspector', 'verification_officer' -> 'operations_manager')
while keeping repair tasks, repair evidence, crew records, and verification decisions intact.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "89ad12f3c586"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Convert deprecated crew/verifier roles to the 4-role model cleanly."""
    bind = op.get_bind()

    # Preserve user IDs and repair_evidences / verification_decisions / crew_members FK links
    bind.execute(
        sa.text(
            "UPDATE users SET role = 'field_inspector' WHERE role = 'maintenance_crew'"
        )
    )
    bind.execute(
        sa.text(
            "UPDATE users SET role = 'operations_manager' WHERE role = 'verification_officer'"
        )
    )

    bind.execute(
        sa.text(
            "UPDATE invitations SET role = 'field_inspector' WHERE role = 'maintenance_crew'"
        )
    )
    bind.execute(
        sa.text(
            "UPDATE invitations SET role = 'operations_manager' WHERE role = 'verification_officer'"
        )
    )
    bind.execute(
        sa.text(
            "UPDATE invitations SET role = 'admin' WHERE role = 'owner' AND accepted_at IS NULL"
        )
    )

    bind.execute(
        sa.text(
            "UPDATE notifications SET recipient_role = 'field_inspector' WHERE recipient_role = 'maintenance_crew'"
        )
    )
    bind.execute(
        sa.text(
            "UPDATE notifications SET recipient_role = 'operations_manager' WHERE recipient_role = 'verification_officer'"
        )
    )


def downgrade() -> None:
    """One-way role consolidation; role history cannot be uniquely split back without loss."""
    pass
