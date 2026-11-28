import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class AgentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    hostname: str = Field(min_length=1, max_length=255)
    category: str = Field("general", min_length=1, max_length=50)
    os: str = "unknown"
    arch: str = "unknown"


class AgentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: Optional[str] = Field(None, min_length=1, max_length=50)


class AgentEnrollment(BaseModel):
    agent_id: uuid.UUID
    enrollment_token: str


class AgentOut(BaseModel):
    id: uuid.UUID
    hostname: str
    ip: Optional[str] = None
    os: str
    arch: str
    category: str
    cpu_limit: int
    status: str
    last_seen: Optional[datetime] = None
    created_at: datetime
    version: Optional[str] = None
    current_scan_id: Optional[uuid.UUID] = None

    model_config = {"from_attributes": True}
