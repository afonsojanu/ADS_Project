from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker, create_async_engine

from ads.config import Settings


def create_engine(settings: Settings) -> AsyncEngine:
    return create_async_engine(
        settings.database_url.get_secret_value(),
        pool_pre_ping=True,
        connect_args={"timeout": 2},
    )


def session_factory(engine: AsyncEngine):
    return async_sessionmaker(engine, expire_on_commit=False)
