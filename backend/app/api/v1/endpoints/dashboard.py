"""
Dashboard aggregate statistics endpoint.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.agent import Agent
from app.models.detection import Detection
from app.models.scan import Scan
from app.models.user import User
from app.schemas.dashboard import DailyDetection, DashboardStats, RecentActivity, SeverityCount

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStats)
async def get_stats(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)
    twenty_four_hours_ago = now - timedelta(hours=24)

    # Agent counts
    total_agents = (await db.execute(select(func.count(Agent.id)))).scalar_one()
    online_agents = (
        await db.execute(
            select(func.count(Agent.id)).where(Agent.status.in_(["connected", "idle", "scanning"]))
        )
    ).scalar_one()
    scanning_agents = (
        await db.execute(select(func.count(Agent.id)).where(Agent.status == "scanning"))
    ).scalar_one()

    # Active scans (status == 'running')
    active_scans = (
        await db.execute(select(func.count(Scan.id)).where(Scan.status == "running"))
    ).scalar_one()

    # Total detections
    total_detections = (await db.execute(select(func.count(Detection.id)))).scalar_one()

    # Detections in last 24h
    detections_last_24h = (
        await db.execute(
            select(func.count(Detection.id)).where(Detection.timestamp >= twenty_four_hours_ago)
        )
    ).scalar_one()

    # Severity breakdown
    sev_rows = (
        await db.execute(
            select(Detection.severity, func.count(Detection.id)).group_by(Detection.severity)
        )
    ).all()
    sev_map = {r[0]: r[1] for r in sev_rows}
    severity_breakdown = SeverityCount(
        critical=sev_map.get("critical", 0),
        high=sev_map.get("high", 0),
        medium=sev_map.get("medium", 0),
        low=sev_map.get("low", 0),
    )

    # Detections over time (last 30 days, daily)
    daily_rows = (
        await db.execute(
            select(
                func.date_trunc("day", Detection.timestamp).label("day"),
                func.count(Detection.id),
            )
            .where(Detection.timestamp >= thirty_days_ago)
            .group_by("day")
            .order_by("day")
        )
    ).all()
    detections_over_time = [
        DailyDetection(date=r[0].strftime("%Y-%m-%d"), count=r[1]) for r in daily_rows
    ]

    # Recent activity feed (last 10 detections)
    recent_detections = (
        await db.execute(
            select(Detection).order_by(Detection.timestamp.desc()).limit(10)
        )
    ).scalars().all()
    recent_activity = [
        RecentActivity(
            type="detection",
            message=d.message[:120],
            timestamp=d.timestamp.isoformat(),
            severity=d.severity,
        )
        for d in recent_detections
    ]

    return DashboardStats(
        total_agents=total_agents,
        online_agents=online_agents,
        scanning_agents=scanning_agents,
        active_scans=active_scans,
        total_detections=total_detections,
        detections_last_24h=detections_last_24h,
        critical_count=sev_map.get("critical", 0),
        high_count=sev_map.get("high", 0),
        medium_count=sev_map.get("medium", 0),
        low_count=sev_map.get("low", 0),
        severity_breakdown=severity_breakdown,
        detections_over_time=detections_over_time,
        recent_activity=recent_activity,
    )

