"""Read-only assessment history."""
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.agent import Agent
from app.models.detection import Detection
from app.models.scan import Scan
from app.models.user import User
from app.schemas.scan import ScanOut

router = APIRouter(prefix="/scans", tags=["scans"])


def _scan_to_out(scan: Scan, hostname: str | None, counts: dict | None = None) -> ScanOut:
    counts = counts or {}
    return ScanOut(
        id=scan.id, agent_id=scan.agent_id, agent_hostname=hostname,
        started_at=scan.started_at, finished_at=scan.finished_at, status=scan.status,
        summary=scan.summary, total_detections=counts.get("total", 0),
        critical_count=counts.get("critical", 0), high_count=counts.get("high", 0),
    )


@router.get("", response_model=List[ScanOut])
async def list_scans(
    agent_id: uuid.UUID | None = None,
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = (
        select(Scan, Agent.hostname)
        .join(Agent, Agent.id == Scan.agent_id)
        .order_by(Scan.started_at.desc())
    )
    if agent_id:
        q = q.where(Scan.agent_id == agent_id)
    if status:
        q = q.where(Scan.status == status)
    q = q.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(q)
    rows = result.all()

    scans = [row[0] for row in rows]
    hostnames = {row[0].id: row[1] for row in rows}

    # Aggregate detection counts per scan in a single grouped query (avoid N+1)
    counts: dict = {}
    if scans:
        scan_ids = [s.id for s in scans]
        count_result = await db.execute(
            select(Detection.scan_id, Detection.severity, func.count())
            .where(Detection.scan_id.in_(scan_ids))
            .group_by(Detection.scan_id, Detection.severity)
        )
        for sid, severity, n in count_result.all():
            entry = counts.setdefault(sid, {"total": 0, "critical": 0, "high": 0})
            entry["total"] += n
            if severity in ("critical", "high"):
                entry[severity] += n

    return [_scan_to_out(s, hostnames.get(s.id), counts.get(s.id)) for s in scans]


@router.get("/{scan_id}", response_model=ScanOut)
async def get_scan(
    scan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Scan, Agent.hostname).join(Agent, Agent.id == Scan.agent_id).where(Scan.id == scan_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Scan not found")
    scan, hostname = row

    count_result = await db.execute(
        select(Detection.severity, func.count())
        .where(Detection.scan_id == scan_id)
        .group_by(Detection.severity)
    )
    counts = {"total": 0, "critical": 0, "high": 0}
    for severity, n in count_result.all():
        counts["total"] += n
        if severity in ("critical", "high"):
            counts[severity] += n

    return _scan_to_out(scan, hostname, counts)
