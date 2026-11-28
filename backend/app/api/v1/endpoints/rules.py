"""
YARA rule upload and management.
"""
import uuid
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_analyst
from app.db.session import get_db
from app.models.user import User
from app.models.yara_rule import YaraRule
from app.schemas.yara_rule import YaraRuleOut
from app.services.storage import storage_service

router = APIRouter(prefix="/rules", tags=["rules"])


@router.post("", response_model=YaraRuleOut, status_code=201)
async def upload_rule(
    name: str = Form(...),
    description: str = Form(""),
    tags: str = Form(""),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_analyst),
):
    if not file.filename.endswith(".yar") and not file.filename.endswith(".yara"):
        raise HTTPException(status_code=400, detail="Only .yar / .yara files are accepted")
    content = await file.read()
    object_key = f"rules/{uuid.uuid4()}/{file.filename}"
    await storage_service.upload_bytes(
        bucket=storage_service.bucket_yara,
        key=object_key,
        data=content,
        content_type="text/plain",
    )
    rule = YaraRule(
        name=name,
        description=description or None,
        file_path=object_key,
        file_size=len(content),
        uploaded_by=current_user.email,
        tags=tags or None,
    )
    db.add(rule)
    await db.flush()
    await db.refresh(rule)
    return rule


@router.get("", response_model=List[YaraRuleOut])
async def list_rules(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(YaraRule).order_by(YaraRule.uploaded_at.desc()))
    return result.scalars().all()


@router.get("/{rule_id}/download-url")
async def get_download_url(
    rule_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(YaraRule).where(YaraRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    url = await storage_service.presign_get(storage_service.bucket_yara, rule.file_path)
    return {"url": url}


@router.delete("/{rule_id}", status_code=204)
async def delete_rule(
    rule_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_analyst),
):
    result = await db.execute(select(YaraRule).where(YaraRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    await storage_service.delete_object(storage_service.bucket_yara, rule.file_path)
    await db.delete(rule)

