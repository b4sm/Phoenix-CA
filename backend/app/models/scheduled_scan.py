"""
ScheduledScan model – a recurring scan definition evaluated by the in-process
scheduler loop (app/scheduler.py).
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class ScheduledScan(Base):
    __tablename__ = "scheduled_scans"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # scope: agent | category | all
    scope: Mapped[str] = mapped_column(String(20), nullable=False, default="all")
    agent_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    category: Mapped[str | None] = mapped_column(String(50), nullable=True)

    yara_args: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    hayabusa_cmd: Mapped[str | None] = mapped_column(Text, nullable=True)
    rule_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    interval_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)

    last_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)

    created_by: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
