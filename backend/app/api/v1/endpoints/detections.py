"""
Detection query and export endpoint.
"""
import csv
import io
import json
import uuid
from datetime import datetime
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.detection import Detection
from app.models.agent import Agent
from app.models.scan import Scan
from app.models.user import User
from app.schemas.detection import DetectionHostGroupOut, DetectionOut, DetectionScanGroupOut

router = APIRouter(prefix="/detections", tags=["detections"])


def _build_query(
    agent_id, scan_id, severity, stage, from_dt, to_dt, search
):
    filters = []
    if agent_id:
        filters.append(Detection.agent_id == agent_id)
    if scan_id:
        filters.append(Detection.scan_id == scan_id)
    if severity:
        filters.append(Detection.severity.in_(severity))
    if stage:
        filters.append(Detection.stage == stage)
    if from_dt:
        filters.append(Detection.timestamp >= from_dt)
    if to_dt:
        filters.append(Detection.timestamp <= to_dt)
    if search:
        filters.append(Detection.message.ilike(f"%{search}%"))
    q = select(Detection).order_by(Detection.timestamp.desc())
    if filters:
        q = q.where(and_(*filters))
    return q


@router.get("", response_model=List[DetectionOut])
async def list_detections(
    agent_id: Optional[uuid.UUID] = Query(None),
    scan_id: Optional[uuid.UUID] = Query(None),
    severity: Optional[List[str]] = Query(None),
    stage: Optional[str] = Query(None),
    from_dt: Optional[datetime] = Query(None),
    to_dt: Optional[datetime] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = _build_query(agent_id, scan_id, severity, stage, from_dt, to_dt, search)
    q = q.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(q)
    return result.scalars().all()


@router.get("/by-scan", response_model=List[DetectionScanGroupOut])
async def list_detections_by_scan(
    agent_id: Optional[uuid.UUID] = Query(None),
    scan_id: Optional[uuid.UUID] = Query(None),
    severity: Optional[List[str]] = Query(None),
    stage: Optional[str] = Query(None),
    from_dt: Optional[datetime] = Query(None),
    to_dt: Optional[datetime] = Query(None),
    search: Optional[str] = Query(None),
    scan_limit: int = Query(50, ge=1, le=200),
    detections_per_scan: int = Query(10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Return recent detections grouped by scan for scan-centric visibility."""
    q = _build_query(agent_id, scan_id, severity, stage, from_dt, to_dt, search).limit(1000)
    result = await db.execute(q)
    rows = result.scalars().all()

    groups: Dict[uuid.UUID, dict] = {}
    for detection in rows:
        group = groups.setdefault(
            detection.scan_id,
            {
                "scan_id": detection.scan_id,
                "agent_id": detection.agent_id,
                "first_detection_at": detection.timestamp,
                "last_detection_at": detection.timestamp,
                "total": 0,
                "critical_count": 0,
                "high_count": 0,
                "medium_count": 0,
                "low_count": 0,
                "yara_count": 0,
                "hayabusa_count": 0,
                "detections": [],
            },
        )
        group["total"] += 1
        group["first_detection_at"] = min(group["first_detection_at"], detection.timestamp)
        group["last_detection_at"] = max(group["last_detection_at"], detection.timestamp)
        if detection.severity in ("critical", "high", "medium", "low"):
            group[f"{detection.severity}_count"] += 1
        if detection.stage in ("yara", "hayabusa"):
            group[f"{detection.stage}_count"] += 1
        if len(group["detections"]) < detections_per_scan:
            group["detections"].append(detection)

    if not groups:
        return []

    scan_ids = list(groups.keys())[:scan_limit]
    meta_result = await db.execute(
        select(Scan, Agent)
        .join(Agent, Agent.id == Scan.agent_id)
        .where(Scan.id.in_(scan_ids))
    )
    metadata = {scan.id: (scan, agent) for scan, agent in meta_result.all()}

    output = []
    for sid in scan_ids:
        scan, agent = metadata.get(sid, (None, None))
        if not scan:
            continue
        group = groups[sid]
        output.append({
            **group,
            "agent_hostname": agent.hostname if agent else None,
            "status": scan.status,
            "started_at": scan.started_at,
            "finished_at": scan.finished_at,
        })
    return output


@router.get("/by-host", response_model=List[DetectionHostGroupOut])
async def list_detections_by_host(
    agent_id: Optional[uuid.UUID] = Query(None),
    scan_id: Optional[uuid.UUID] = Query(None),
    severity: Optional[List[str]] = Query(None),
    stage: Optional[str] = Query(None),
    from_dt: Optional[datetime] = Query(None),
    to_dt: Optional[datetime] = Query(None),
    search: Optional[str] = Query(None),
    host_limit: int = Query(50, ge=1, le=200),
    detections_per_host: int = Query(10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Return recent detections grouped by agent hostname for host-centric visibility."""
    q = _build_query(agent_id, scan_id, severity, stage, from_dt, to_dt, search).limit(2000)
    result = await db.execute(q)
    rows = result.scalars().all()

    if not rows:
        return []

    agent_ids = {detection.agent_id for detection in rows}
    agent_result = await db.execute(select(Agent).where(Agent.id.in_(agent_ids)))
    agents = {agent.id: agent for agent in agent_result.scalars().all()}

    groups: Dict[str, dict] = {}
    for detection in rows:
        agent = agents.get(detection.agent_id)
        hostname = agent.hostname if agent else f"unknown-{str(detection.agent_id)[:8]}"
        group = groups.setdefault(
            hostname,
            {
                "hostname": hostname,
                "agent_ids": set(),
                "scan_ids": set(),
                "first_detection_at": detection.timestamp,
                "last_detection_at": detection.timestamp,
                "total": 0,
                "critical_count": 0,
                "high_count": 0,
                "medium_count": 0,
                "low_count": 0,
                "yara_count": 0,
                "hayabusa_count": 0,
                "detections": [],
            },
        )
        group["agent_ids"].add(detection.agent_id)
        group["scan_ids"].add(detection.scan_id)
        group["total"] += 1
        group["first_detection_at"] = min(group["first_detection_at"], detection.timestamp)
        group["last_detection_at"] = max(group["last_detection_at"], detection.timestamp)
        if detection.severity in ("critical", "high", "medium", "low"):
            group[f"{detection.severity}_count"] += 1
        if detection.stage in ("yara", "hayabusa"):
            group[f"{detection.stage}_count"] += 1
        if len(group["detections"]) < detections_per_host:
            group["detections"].append(detection)

    output = []
    for group in list(groups.values())[:host_limit]:
        agent_ids_list = sorted(group["agent_ids"], key=str)
        scan_ids_list = sorted(group["scan_ids"], key=str)
        output.append({
            **group,
            "agent_ids": agent_ids_list,
            "agent_count": len(agent_ids_list),
            "scan_ids": scan_ids_list,
            "scan_count": len(scan_ids_list),
        })
    return output


@router.get("/export")
async def export_detections(
    format: str = Query("csv", pattern="^(csv|json)$"),
    agent_id: Optional[uuid.UUID] = Query(None),
    scan_id: Optional[uuid.UUID] = Query(None),
    severity: Optional[List[str]] = Query(None),
    stage: Optional[str] = Query(None),
    from_dt: Optional[datetime] = Query(None),
    to_dt: Optional[datetime] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = _build_query(agent_id, scan_id, severity, stage, from_dt, to_dt, search)
    result = await db.execute(q)
    rows = result.scalars().all()

    if format == "json":
        data = [DetectionOut.model_validate(r).model_dump(mode="json") for r in rows]
        return StreamingResponse(
            io.BytesIO(json.dumps(data, indent=2).encode()),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=detections.json"},
        )

    # CSV
    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        fieldnames=["id", "scan_id", "agent_id", "timestamp", "stage", "severity", "message"],
    )
    writer.writeheader()
    for r in rows:
        writer.writerow({
            "id": str(r.id),
            "scan_id": str(r.scan_id),
            "agent_id": str(r.agent_id),
            "timestamp": r.timestamp.isoformat(),
            "stage": r.stage,
            "severity": r.severity,
            "message": r.message,
        })
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=detections.csv"},
    )

