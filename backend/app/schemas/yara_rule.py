import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class YaraRuleOut(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    file_path: str
    file_size: Optional[int] = None
    uploaded_by: Optional[str] = None
    uploaded_at: datetime
    tags: Optional[str] = None

    model_config = {"from_attributes": True}

