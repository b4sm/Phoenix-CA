import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ScanOut(BaseModel):
    id: uuid.UUID
    agent_id: uuid.UUID
    agent_hostname: Optional[str] = None
    started_at: datetime
    finished_at: Optional[datetime] = None
    status: str
    summary: Optional[str] = None
    total_detections: int = 0
    critical_count: int = 0
    high_count: int = 0

    model_config = {"from_attributes": True}
