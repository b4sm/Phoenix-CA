"""
FastAPI dependency injectors: current user, DB session, role guards.
"""
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User

bearer = HTTPBearer(auto_error=True)


async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    user = await user_for_access_token(db, creds.credentials)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token")
    return user


async def user_for_access_token(db: AsyncSession, token: str) -> User | None:
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None
    try:
        user_id = UUID(payload.get("sub", ""))
    except (ValueError, TypeError, AttributeError):
        return None
    user = await db.get(User, user_id)
    return user if user and user.is_active else None


def require_roles(*roles: str):
    async def _guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {roles}",
            )
        return current_user
    return _guard


require_admin = require_roles("admin")
require_analyst = require_roles("admin", "analyst")
require_viewer = require_roles("admin", "analyst", "viewer")

