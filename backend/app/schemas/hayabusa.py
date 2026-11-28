import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class HayabusaPackageOut(BaseModel):
    id: uuid.UUID
    name: str
    version: Optional[str] = None
    file_path: str
    file_size: Optional[int] = None
    uploaded_by: Optional[str] = None
    uploaded_at: datetime

    model_config = {"from_attributes": True}

