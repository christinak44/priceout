"""
Shared pytest fixtures for the merged backend.

Harvested from Track A's conftest pattern (ASGITransport + dependency-override
injection), adapted to Track B's architecture (async SQLAlchemy 2.0 +
``Depends(get_session)``).

Guarantees, per acceptance criteria:
  - Each test runs against an isolated in-memory SQLite DB. A ``StaticPool``
    keeps one shared connection so tables persist across sessions.
  - The ``client`` fixture drives the app in-process over ``ASGITransport`` —
    no sockets are opened.
  - The background verifier is stubbed to a no-op, so no test can reach a real
    retailer URL. **No test hits a live network.**
"""

from __future__ import annotations

from collections.abc import AsyncIterator

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import presentation.routes.report_price as report_price_module
from infrastructure.database import Base, get_session
from main import app

TEST_DB_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DB_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSessionFactory: async_sessionmaker[AsyncSession] = async_sessionmaker(
    test_engine, expire_on_commit=False
)


async def _override_get_session() -> AsyncIterator[AsyncSession]:
    async with TestSessionFactory() as session:
        yield session


@pytest.fixture(autouse=True)
async def _setup_db(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[None]:
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    app.dependency_overrides[get_session] = _override_get_session

    # Reset the module-global rate limiter so tests don't bleed into each other.
    report_price_module._rate_limiter._buckets.clear()

    # Never let the background verifier touch the network in tests.
    async def _no_network_verify(*_args: object, **_kwargs: object) -> None:
        return None

    monkeypatch.setattr(report_price_module, "verify_price", _no_network_verify)

    yield

    app.dependency_overrides.clear()
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


@pytest.fixture
def session_factory() -> async_sessionmaker[AsyncSession]:
    """Direct DB access so tests can assert *persistence*, not just HTTP status."""
    return TestSessionFactory
