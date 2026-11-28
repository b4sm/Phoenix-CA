"""Add per-agent enrollment credential digests."""
from alembic import op
import sqlalchemy as sa

revision = "0004_agent_enrollment"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("agents", sa.Column("enrollment_digest", sa.String(64), nullable=True))


def downgrade():
    op.drop_column("agents", "enrollment_digest")
