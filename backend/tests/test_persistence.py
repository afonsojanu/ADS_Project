import os
from uuid import uuid4

import pytest
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from ads.models import Collection, CollectionItem, Dataset, SourceReference

pytestmark = pytest.mark.skipif(
    not os.environ.get("ADS_TEST_DATABASE_URL"), reason="Requer PostgreSQL de teste com migrações"
)


@pytest.fixture
async def session():
    engine = create_async_engine(os.environ["ADS_TEST_DATABASE_URL"])
    async with engine.connect() as connection:
        transaction = await connection.begin()
        factory = async_sessionmaker(bind=connection, join_transaction_mode="create_savepoint")
        async with factory() as value:
            yield value
        await transaction.rollback()
    await engine.dispose()


async def add_dataset(session):
    value = Dataset(title="Dados de teste", doi=f"10.0000/{uuid4()}", license=None)
    session.add(value)
    await session.flush()
    return value


async def test_collection_cascade_preserves_dataset_and_other_collection(session):
    dataset = await add_dataset(session)
    first = Collection(owner_id="session-a", name="Primeira")
    second = Collection(owner_id="session-b", name="Segunda")
    session.add_all([first, second])
    await session.flush()
    session.add_all(
        [
            CollectionItem(collection_id=first.id, dataset_id=dataset.id),
            CollectionItem(collection_id=second.id, dataset_id=dataset.id),
        ]
    )
    await session.flush()
    await session.execute(delete(Collection).where(Collection.id == first.id))
    assert await session.get(Dataset, dataset.id) is not None
    rows = (await session.execute(select(CollectionItem))).scalars().all()
    assert any(row.collection_id == second.id for row in rows)
    assert not any(row.collection_id == first.id for row in rows)


async def test_duplicate_selection_is_rejected(session):
    dataset = await add_dataset(session)
    collection = Collection(owner_id="session-a", name="Seleção")
    session.add(collection)
    await session.flush()
    session.add(CollectionItem(collection_id=collection.id, dataset_id=dataset.id))
    await session.flush()
    with pytest.raises(IntegrityError):
        async with session.begin_nested():
            session.add(CollectionItem(collection_id=collection.id, dataset_id=dataset.id))
            await session.flush()


async def test_source_reference_preserves_metadata_and_unique_identity(session):
    dataset = await add_dataset(session)
    external_id = str(uuid4())
    raw = {"missing_license": None, "creators": [{"name": "Exemplo"}]}
    reference = SourceReference(
        dataset_id=dataset.id,
        source="zenodo",
        external_id=external_id,
        url="https://zenodo.org/records/123",
        original_metadata=raw,
    )
    session.add(reference)
    await session.flush()
    session.expire_all()
    recovered = (
        await session.execute(
            select(SourceReference).where(SourceReference.external_id == external_id)
        )
    ).scalar_one()
    assert recovered.original_metadata == raw
    assert recovered.retrieved_at.tzinfo is not None
    with pytest.raises(IntegrityError):
        async with session.begin_nested():
            session.add(
                SourceReference(
                    dataset_id=recovered.dataset_id,
                    source="zenodo",
                    external_id=external_id,
                    url=recovered.url,
                    original_metadata={},
                )
            )
            await session.flush()
