"""add crew lead_id

Revision ID: b3c4d5e6f7a8
Revises: 89ad12f3c586
Create Date: 2026-12-08 09:28:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b3c4d5e6f7a8"
down_revision: Union[str, Sequence[str], None] = "89ad12f3c586"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("crews") as batch_op:
        batch_op.add_column(sa.Column("lead_id", sa.String(length=36), nullable=True))
        batch_op.create_index("ix_crews_lead_id", ["lead_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_crews_lead_id_users",
            "users",
            ["lead_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    with op.batch_alter_table("crews") as batch_op:
        batch_op.drop_constraint("fk_crews_lead_id_users", type_="foreignkey")
        batch_op.drop_index("ix_crews_lead_id")
        batch_op.drop_column("lead_id")
