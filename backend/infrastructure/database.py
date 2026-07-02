from sqlalchemy import Boolean, DateTime, Float, Integer, String, func, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

import os

# Deploy-configurable: set PRICEPRISM_DATABASE_URL to a persistent path/DSN in
# production (e.g. a mounted volume, or a Postgres DSN once #3 lands).
DATABASE_URL = os.environ.get(
    "PRICEPRISM_DATABASE_URL", "sqlite+aiosqlite:///./priceprism.db"
)

engine = create_async_engine(DATABASE_URL, echo=False)

SessionFactory: async_sessionmaker[AsyncSession] = async_sessionmaker(
    engine, expire_on_commit=False
)


class Base(DeclarativeBase):
    pass


class PriceReport(Base):
    __tablename__ = "price_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    clean_url: Mapped[str] = mapped_column(String, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String, nullable=False)
    reported_price: Mapped[float] = mapped_column(Float, nullable=False)
    original_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    verified_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    verified_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    region: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_prime_member: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    is_logged_in: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    device_type: Mapped[str | None] = mapped_column(String(16), nullable=True)


async def create_tables() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Inline migration — safe to run repeatedly on existing DBs
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN original_price REAL"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN verified_price REAL"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN verified_at DATETIME"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN region VARCHAR(32)"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN is_prime_member BOOLEAN"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN is_logged_in BOOLEAN"))
        except Exception:
            pass  # Column already exists
        try:
            await conn.execute(text("ALTER TABLE price_reports ADD COLUMN device_type VARCHAR(16)"))
        except Exception:
            pass  # Column already exists


async def get_session() -> AsyncSession:  # type: ignore[return]
    async with SessionFactory() as session:
        yield session
