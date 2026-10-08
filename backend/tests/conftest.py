import json
import os
from pathlib import Path
from unittest.mock import AsyncMock

import pytest
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from ads.collections import db_session
from ads.config import Settings
from ads.connectors.zenodo import map_dataset
from ads.main import create_app


@pytest.fixture
async def collection_app():
    address = os.environ.get("ADS_TEST_DATABASE_URL")
    if not address:
        pytest.skip("Requer PostgreSQL de teste com migrações")
    engine = create_async_engine(address)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        factory = async_sessionmaker(
            bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False
        )
        async with factory() as session:
            app = create_app(Settings(database_url=SecretStr(address)))

            async def override():
                yield session

            app.dependency_overrides[db_session] = override
            app.state.test_session = session
            async with app.router.lifespan_context(app):
                payload = json.loads((Path(__file__).parent / "fixtures/zenodo.json").read_text())
                record = map_dataset(payload["hits"]["hits"][0])
                app.state.discovery.connectors["zenodo"].detail = AsyncMock(return_value=record)
                yield app
        await transaction.rollback()
    await engine.dispose()
