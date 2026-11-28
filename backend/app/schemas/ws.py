"""Validated, outbound-only agent telemetry."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, TypeAdapter


class Report(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Register(Report):
    type: Literal["register"]
    hostname: str = Field(min_length=1, max_length=255)
    os: str = Field(min_length=1, max_length=20)
    arch: str = Field(min_length=1, max_length=20)
    version: str = Field(min_length=1, max_length=20)


class Heartbeat(Report):
    type: Literal["heartbeat"]


class ScanStarted(Report):
    type: Literal["scan_started"]
    scan_id: UUID


class Finding(Report):
    type: Literal["detection"]
    scan_id: UUID
    timestamp: AwareDatetime
    stage: Literal["yara", "hayabusa"]
    severity: Literal["critical", "high", "medium", "low"]
    message: str = Field(min_length=1, max_length=2048)
    context: dict | None = None


class ScanComplete(Report):
    type: Literal["scan_complete"]
    scan_id: UUID
    status: Literal["completed", "failed"]


reports = TypeAdapter(Annotated[
    Register | Heartbeat | ScanStarted | Finding | ScanComplete,
    Field(discriminator="type"),
])
