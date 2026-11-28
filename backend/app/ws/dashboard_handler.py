"""Authorize dashboard viewers before adding the socket to the live feed."""
import asyncio
import time

from fastapi import WebSocket, WebSocketDisconnect
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from typing import Literal

from app.core.deps import user_for_access_token
from app.core.security import decode_token
from app.db.session import AsyncSessionLocal
from app.ws.manager import ws_manager


class Authentication(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: Literal["authenticate"]
    token: str = Field(min_length=1, max_length=4096)


async def handle_dashboard_ws(ws: WebSocket) -> None:
    await ws.accept()
    try:
        raw = await asyncio.wait_for(ws.receive_text(), timeout=5)
        auth = Authentication.model_validate_json(raw)
        async with AsyncSessionLocal() as db:
            user = await user_for_access_token(db, auth.token)
        if user is None:
            await ws.close(code=1008)
            return
        expiration = decode_token(auth.token)
        remaining = expiration["exp"] - time.time() if expiration else 0
        if remaining <= 0:
            await ws.close(code=1008)
            return
        await ws.send_json({"type": "ready"})
        ws_manager.dashboards.add(ws)
        async with asyncio.timeout(remaining):
            while True:
                await ws.receive_text()
    except (TimeoutError, ValidationError):
        try:
            await ws.close(code=1008)
        except RuntimeError:
            pass
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.dashboards.discard(ws)
