"""
Agent, AgentRule (M2M), AgentHayabusa (M2M) models.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Agent(Base):
    __tablename__ = "agents"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    enrollment_digest: Mapped[str | None] = mapped_column(String(64), nullable=True)
    hostname: Mapped[str] = mapped_column(String(255), nullable=False)
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    os: Mapped[str] = mapped_column(String(20), nullable=False, default="unknown")
    # os: windows | linux
    arch: Mapped[str] = mapped_column(String(20), nullable=False, default="x64")
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="general")
    # category: environment | hr | finance | it | general …
    cpu_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="disconnected")
    # status: connected | disconnected | scanning
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    version: Mapped[str | None] = mapped_column(String(20), nullable=True)

    scans: Mapped[list["Scan"]] = relationship(
        "Scan", back_populates="agent", lazy="select", passive_deletes=True
    )
    detections: Mapped[list["Detection"]] = relationship(
        "Detection", back_populates="agent", lazy="select", passive_deletes=True
    )
    rules: Mapped[list["AgentRule"]] = relationship(
        "AgentRule", back_populates="agent", lazy="select", passive_deletes=True
    )
    hayabusa_packages: Mapped[list["AgentHayabusa"]] = relationship(
        "AgentHayabusa", back_populates="agent", lazy="select", passive_deletes=True
    )


class AgentRule(Base):
    """Many-to-many: Agent ↔ YaraRule."""
    __tablename__ = "agent_rules"

    agent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), primary_key=True
    )
    rule_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("yara_rules.id", ondelete="CASCADE"), primary_key=True
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    agent: Mapped["Agent"] = relationship("Agent", back_populates="rules")
    rule: Mapped["YaraRule"] = relationship("YaraRule", back_populates="agent_assignments")


class AgentHayabusa(Base):
    """Many-to-many: Agent ↔ HayabusaPackage."""
    __tablename__ = "agent_hayabusa"

    agent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), primary_key=True
    )
    package_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hayabusa_packages.id", ondelete="CASCADE"), primary_key=True
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    agent: Mapped["Agent"] = relationship("Agent", back_populates="hayabusa_packages")
    package: Mapped["HayabusaPackage"] = relationship("HayabusaPackage", back_populates="agent_assignments")

