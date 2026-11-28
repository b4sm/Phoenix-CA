from typing import Dict, List
from pydantic import BaseModel


class SeverityCount(BaseModel):
    critical: int = 0
    high: int = 0
    medium: int = 0
    low: int = 0


class DailyDetection(BaseModel):
    date: str  # ISO date string YYYY-MM-DD
    count: int


class RecentActivity(BaseModel):
    type: str  # detection | agent_connected | agent_disconnected | scan_completed
    message: str
    timestamp: str
    severity: str | None = None


class DashboardStats(BaseModel):
    # Flat fields expected by the frontend
    total_agents: int
    online_agents: int          # agents with status == 'connected'
    scanning_agents: int        # agents with status == 'scanning'
    active_scans: int           # currently running scans
    total_detections: int
    detections_last_24h: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    # Extended data (used by charts / activity feed)
    severity_breakdown: SeverityCount
    detections_over_time: List[DailyDetection]
    recent_activity: List[RecentActivity]

