"""scheduled_scans table

Revision ID: 0003
Revises: 0002
Create Date: 2026-02-01 00:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "scheduled_scans",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("scope", sa.String(20), nullable=False, server_default="all"),
        sa.Column("agent_ids", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("category", sa.String(50), nullable=True),
        sa.Column("yara_args", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("hayabusa_cmd", sa.Text(), nullable=True),
        sa.Column("rule_ids", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("interval_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("last_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scheduled_scans_next_run_at", "scheduled_scans", ["next_run_at"])


def downgrade() -> None:
    op.drop_index("ix_scheduled_scans_next_run_at", table_name="scheduled_scans")
    op.drop_table("scheduled_scans")
