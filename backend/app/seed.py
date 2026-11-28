"""Seed a local admin and a repeatable Phoenix CA demo dataset.

Run: python -m app.seed
"""

import asyncio
import secrets

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal, engine
from app.demo_seed import seed_demo_data
from app.models.user import User


ADMIN_EMAIL = "admin@phoenixca.local"


async def seed():
    admin_password = secrets.token_urlsafe(24)
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(User).where(User.email == ADMIN_EMAIL))
            admin_created = result.scalar_one_or_none() is None
            if admin_created:
                db.add(
                    User(
                        email=ADMIN_EMAIL,
                        username="admin",
                        hashed_password=hash_password(admin_password),
                        role="admin",
                        is_active=True,
                    )
                )

            counts = await seed_demo_data(db, ADMIN_EMAIL)
            await db.commit()
        except Exception:
            await db.rollback()
            raise

    if admin_created:
        print(f"Admin user created: {ADMIN_EMAIL} / {admin_password}")
        print("Save this generated password. It is only shown when the account is created.")
    else:
        print(f"Admin user already exists: {ADMIN_EMAIL}")

    summary = ", ".join(f"{name}={count}" for name, count in counts.items())
    print(f"Demo data ready ({summary}).")
    print("Demo records are clearly labeled and safe to reseed.")


async def main():
    try:
        await seed()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
