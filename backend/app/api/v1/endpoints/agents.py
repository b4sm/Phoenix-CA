"""Agent inventory and enrollment."""
import secrets
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_admin, require_analyst
from app.core.security import enrollment_digest
from app.db.session import get_db
from app.models.agent import Agent
from app.models.scan import Scan
from app.models.user import User
from app.schemas.agent import AgentCreate, AgentEnrollment, AgentOut, AgentUpdate
from app.ws.manager import ws_manager

router = APIRouter(prefix="/agents", tags=["agents"])


async def _enrich_agents(agents: List[Agent], db: AsyncSession) -> List[AgentOut]:
    """Attach current_scan_id to each agent from running scans."""
    agent_ids = [a.id for a in agents]
    if not agent_ids:
        return []
    # Fetch all running scans for these agents in one query
    scan_result = await db.execute(
        select(Scan.agent_id, Scan.id).where(
            Scan.agent_id.in_(agent_ids), Scan.status == "running"
        )
    )
    scan_map: dict[uuid.UUID, uuid.UUID] = {row[0]: row[1] for row in scan_result.all()}

    out: List[AgentOut] = []
    for agent in agents:
        obj = AgentOut.model_validate(agent)
        obj.current_scan_id = scan_map.get(agent.id)
        if obj.current_scan_id:
            obj.status = "scanning"
        elif ws_manager.is_agent_connected(agent.id):
            obj.status = "connected"
        out.append(obj)
    return out


@router.get("", response_model=List[AgentOut])
async def list_agents(
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Agent)
    if category:
        q = q.where(Agent.category == category)
    if status:
        q = q.where(Agent.status == status)
    result = await db.execute(q.order_by(Agent.created_at.desc()))
    agents = result.scalars().all()
    return await _enrich_agents(list(agents), db)


@router.post("", response_model=AgentEnrollment, status_code=201)
async def create_agent(
    body: AgentCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    token = secrets.token_hex(32)
    agent = Agent(**body.model_dump(), enrollment_digest=enrollment_digest(token))
    db.add(agent)
    await db.flush()
    await db.refresh(agent)
    return AgentEnrollment(agent_id=agent.id, enrollment_token=token)


@router.get("/{agent_id}", response_model=AgentOut)
async def get_agent(
    agent_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    enriched = await _enrich_agents([agent], db)
    return enriched[0]


@router.patch("/{agent_id}", response_model=AgentOut)
async def update_agent(
    agent_id: uuid.UUID,
    body: AgentUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_analyst),
):
    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(agent, field, value)
    await db.flush()
    await db.refresh(agent)
    return agent


@router.post("/{agent_id}/revoke", status_code=204)
async def revoke_agent(
    agent_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    agent = await db.get(Agent, agent_id)
    if agent is None:
        raise HTTPException(status_code=404, detail="Agent not found")
    agent.enrollment_digest = None
    agent.status = "disconnected"
    await db.commit()
    await ws_manager.close_agent(agent_id)
    return Response(status_code=204)
