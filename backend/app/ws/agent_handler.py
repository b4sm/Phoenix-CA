"""Persist authenticated, agent-originated presence and assessment reports."""
import asyncio
from datetime import datetime, timezone
from uuid import UUID

from fastapi import WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import verify_enrollment
from app.db.session import AsyncSessionLocal
from app.models.agent import Agent
from app.models.detection import Detection
from app.models.scan import Scan
from app.schemas.ws import Finding, Heartbeat, Register, ScanComplete, ScanStarted, reports
from app.ws.manager import ws_manager


class InvalidReport(Exception):
    pass


async def handle_agent_ws(agent_id: UUID, ws: WebSocket) -> None:
    scheme, _, token = ws.headers.get("authorization", "").partition(" ")
    async with AsyncSessionLocal() as db:
        agent = await db.get(Agent, agent_id)
        if (scheme.lower() != "bearer" or len(token) != 64 or agent is None
                or not verify_enrollment(agent.enrollment_digest, token)
                or ws_manager.is_agent_connected(agent_id)):
            await ws.close(code=1008)
            return

    ws_manager.agents[agent_id] = ws
    active_scan: UUID | None = None
    registered = False
    try:
        await ws.accept()
        while True:
            raw = await asyncio.wait_for(ws.receive_text(), timeout=90 if registered else 10)
            if len(raw.encode()) > 65_536:
                raise InvalidReport()
            report = reports.validate_json(raw)
            if not registered and not isinstance(report, Register):
                raise InvalidReport()
            if registered and isinstance(report, Register):
                raise InvalidReport()
            async with AsyncSessionLocal() as db:
                agent = await db.get(Agent, agent_id)
                if agent is None or not verify_enrollment(agent.enrollment_digest, token):
                    raise InvalidReport()
                active_scan, event = await record_report(db, agent, active_scan, report)
                await db.commit()
            registered = True
            if event:
                await ws_manager.broadcast(event)
    except (ValidationError, InvalidReport, TimeoutError):
        try:
            await ws.close(code=1008)
        except RuntimeError:
            pass
    except WebSocketDisconnect:
        pass
    finally:
        try:
            if registered:
                async with AsyncSessionLocal() as db:
                    agent = await db.get(Agent, agent_id)
                    if agent is not None:
                        agent.status = "disconnected"
                    scan = await db.get(Scan, active_scan) if active_scan else None
                    if scan is not None and scan.agent_id == agent_id and scan.status == "running":
                        scan.status = "failed"
                        scan.finished_at = datetime.now(timezone.utc)
                    await db.commit()
        finally:
            ws_manager.agents.pop(agent_id, None)


async def record_report(
    db: AsyncSession, agent: Agent, active: UUID | None, report,
) -> tuple[UUID | None, dict | None]:
    agent.last_seen = datetime.now(timezone.utc)
    if isinstance(report, Register):
        stale = await db.scalars(select(Scan).where(Scan.agent_id == agent.id, Scan.status == "running"))
        for scan in stale:
            scan.status = "failed"
            scan.finished_at = agent.last_seen
        agent.hostname = report.hostname
        agent.os = report.os
        agent.arch = report.arch
        agent.version = report.version
        agent.status = "connected"
        return active, status_event(agent)
    if isinstance(report, Heartbeat):
        return active, None
    if isinstance(report, ScanStarted):
        if active is not None or await db.get(Scan, report.scan_id) is not None:
            raise InvalidReport()
        db.add(Scan(id=report.scan_id, agent_id=agent.id, status="running"))
        agent.status = "scanning"
        return report.scan_id, status_event(agent)
    if active != report.scan_id:
        raise InvalidReport()
    scan = await db.get(Scan, report.scan_id)
    if scan is None or scan.agent_id != agent.id or scan.status != "running":
        raise InvalidReport()
    if isinstance(report, Finding):
        payload = report.model_dump(exclude={"type"})
        db.add(Detection(agent_id=agent.id, **payload))
        return active, {"agent_id": str(agent.id), **report.model_dump(mode="json")}
    if isinstance(report, ScanComplete):
        scan.status = report.status
        scan.finished_at = agent.last_seen
        agent.status = "idle"
        return None, status_event(agent)
    raise InvalidReport()


def status_event(agent: Agent) -> dict:
    return {"type": "agent_status", "agent_id": str(agent.id),
            "status": agent.status, "last_seen": agent.last_seen.isoformat()}
