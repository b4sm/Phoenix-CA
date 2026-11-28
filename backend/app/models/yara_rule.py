"""
YaraRule model – uploaded .yar rule files.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class YaraRule(Base):
    __tablename__ = "yara_rules"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    # S3/MinIO object key
    file_size: Mapped[int | None] = mapped_column(nullable=True)
    uploaded_by: Mapped[str | None] = mapped_column(String(255), nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    tags: Mapped[str | None] = mapped_column(String(512), nullable=True)
    # comma-separated tags

    agent_assignments: Mapped[list["AgentRule"]] = relationship(
        "AgentRule", back_populates="rule", lazy="select"
    )

