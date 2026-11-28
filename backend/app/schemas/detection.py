import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class DetectionOut(BaseModel):
    id: uuid.UUID
    scan_id: uuid.UUID
    agent_id: uuid.UUID
    timestamp: datetime
    stage: str
    severity: str
    message: str
    context: Optional[Dict[str, Any]] = None

    model_config = {"from_attributes": True}


class DetectionScanGroupOut(BaseModel):
    scan_id: uuid.UUID
    agent_id: uuid.UUID
    agent_hostname: Optional[str] = None
    status: str
    started_at: datetime
    finished_at: Optional[datetime] = None
    first_detection_at: Optional[datetime] = None
    last_detection_at: Optional[datetime] = None
    total: int
    critical_count: int = 0
    high_count: int = 0
    medium_count: int = 0
    low_count: int = 0
    yara_count: int = 0
    hayabusa_count: int = 0
    detections: List[DetectionOut]


class DetectionHostGroupOut(BaseModel):
    hostname: str
    agent_ids: List[uuid.UUID]
    agent_count: int
    scan_ids: List[uuid.UUID]
    scan_count: int
    first_detection_at: Optional[datetime] = None
    last_detection_at: Optional[datetime] = None
    total: int
    critical_count: int = 0
    high_count: int = 0
    medium_count: int = 0
    low_count: int = 0
    yara_count: int = 0
    hayabusa_count: int = 0
    detections: List[DetectionOut]


class DetectionFilter(BaseModel):
    agent_id: Optional[uuid.UUID] = None
    scan_id: Optional[uuid.UUID] = None
    severity: Optional[List[str]] = None
    stage: Optional[str] = None
    from_dt: Optional[datetime] = None
    to_dt: Optional[datetime] = None
    search: Optional[str] = None
    page: int = 1
    page_size: int = 50

