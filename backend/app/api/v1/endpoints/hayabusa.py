"""
Hayabusa package upload and management.
"""
import uuid
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_analyst
from app.db.session import get_db
from app.models.hayabusa import HayabusaPackage
from app.models.user import User
from app.schemas.hayabusa import HayabusaPackageOut
from app.services.storage import storage_service

router = APIRouter(prefix="/hayabusa", tags=["hayabusa"])


@router.post("", response_model=HayabusaPackageOut, status_code=201)
async def upload_package(
    name: str = Form(...),
    version: str = Form(""),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_analyst),
):
    if not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Only .zip packages are accepted")
    content = await file.read()
    object_key = f"hayabusa/{uuid.uuid4()}/{file.filename}"
    await storage_service.upload_bytes(
        bucket=storage_service.bucket_hayabusa,
        key=object_key,
        data=content,
        content_type="application/zip",
    )
    pkg = HayabusaPackage(
        name=name,
        version=version or None,
        file_path=object_key,
        file_size=len(content),
        uploaded_by=current_user.email,
    )
    db.add(pkg)
    await db.flush()
    await db.refresh(pkg)
    return pkg


@router.get("", response_model=List[HayabusaPackageOut])
async def list_packages(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(HayabusaPackage).order_by(HayabusaPackage.uploaded_at.desc())
    )
    return result.scalars().all()


@router.get("/{pkg_id}/download-url")
async def get_download_url(
    pkg_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(HayabusaPackage).where(HayabusaPackage.id == pkg_id))
    pkg = result.scalar_one_or_none()
    if not pkg:
        raise HTTPException(status_code=404, detail="Package not found")
    url = await storage_service.presign_get(storage_service.bucket_hayabusa, pkg.file_path)
    return {"url": url}


@router.delete("/{pkg_id}", status_code=204)
async def delete_package(
    pkg_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_analyst),
):
    result = await db.execute(select(HayabusaPackage).where(HayabusaPackage.id == pkg_id))
    pkg = result.scalar_one_or_none()
    if not pkg:
        raise HTTPException(status_code=404, detail="Package not found")
    await storage_service.delete_object(storage_service.bucket_hayabusa, pkg.file_path)
    await db.delete(pkg)

