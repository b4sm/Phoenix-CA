"""platform_config table

Revision ID: 0002
Revises: 0001
Create Date: 2026-01-01 00:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "platform_config",
        sa.Column("key", sa.String(100), primary_key=True, nullable=False),
        sa.Column("value", sa.String(2048), nullable=True),
        sa.PrimaryKeyConstraint("key"),
    )
    # Seed default (empty) tool URL rows so GET always returns them
    op.execute(
        "INSERT INTO platform_config (key, value) VALUES "
        "('yara_url', NULL), "
        "('hayabusa_url', NULL) "
        "ON CONFLICT (key) DO NOTHING"
    )


def downgrade() -> None:
    op.drop_table("platform_config")

