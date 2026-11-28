"""Single-process registry for agent presence and authenticated dashboards."""
import asyncio
from uuid import UUID

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        self.agents: dict[UUID, WebSocket] = {}
        self.dashboards: set[WebSocket] = set()
        self._broadcast_lock = asyncio.Lock()

    def is_agent_connected(self, agent_id: UUID) -> bool:
        return agent_id in self.agents

    async def close_agent(self, agent_id: UUID) -> None:
        socket = self.agents.get(agent_id)
        if socket is not None:
            try:
                await socket.close(code=1008)
            except RuntimeError:
                pass

    async def broadcast(self, event: dict) -> None:
        async def send(socket: WebSocket) -> None:
            try:
                await asyncio.wait_for(socket.send_json(event), timeout=2)
            except (TimeoutError, OSError, RuntimeError):
                self.dashboards.discard(socket)

        async with self._broadcast_lock:
            await asyncio.gather(*(send(socket) for socket in tuple(self.dashboards)))


ws_manager = ConnectionManager()
