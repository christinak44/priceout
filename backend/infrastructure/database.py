from sqlalchemy import Boolean, DateTime, Float, Integer, String, func, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

import os

# Deploy-configurable DB URL. Prefer PRICEOUT_DATABASE_URL; fall back to the
# legacy PRICEPRISM_DATABASE_URL so existing Render/GitHub secrets keep working
# during the rename (either name is accepted).
DATABASE_URL = (
    os.environ.get("PRICEOUT_DATABASE_URL")
    or os.environ.get("PRICEPRISM_DATABASE_URL")
    or "sqlite+aiosqlite:///./priceout.db"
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


# Legacy column back-fills for pre-existing SQLite dev DBs. New deploys and
# Postgres get the full schema from Base.metadata.create_all, so these only run
# on SQLite (and use SQLite type names).
_SQLITE_COLUMN_MIGRATIONS = (
    "ALTER TABLE price_reports ADD COLUMN original_price REAL",
    "ALTER TABLE price_reports ADD COLUMN verified_price REAL",
    "ALTER TABLE price_reports ADD COLUMN verified_at DATETIME",
    "ALTER TABLE price_reports ADD COLUMN region VARCHAR(32)",
    "ALTER TABLE price_reports ADD COLUMN is_prime_member BOOLEAN",
    "ALTER TABLE price_reports ADD COLUMN is_logged_in BOOLEAN",
    "ALTER TABLE price_reports ADD COLUMN device_type VARCHAR(16)",
)


async def create_tables() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if DATABASE_URL.startswith("sqlite"):
            for statement in _SQLITE_COLUMN_MIGRATIONS:
                try:
                    await conn.execute(text(statement))
                except Exception:
                    pass  # column already exists
        elif DATABASE_URL.startswith("postgresql"):
            # Lock Supabase's auto-exposed Data API (PostgREST) on this table:
            # RLS enabled with NO policies = deny-all for the anon/authenticated
            # roles, closing direct read/write via the public anon key. Our app
            # connects as the table owner, which bypasses RLS — so app access is
            # unaffected. Idempotent (enabling already-enabled RLS is a no-op).
            await conn.execute(
                text("ALTER TABLE price_reports ENABLE ROW LEVEL SECURITY")
            )


async def get_session() -> AsyncSession:  # type: ignore[return]
    async with SessionFactory() as session:
        yield session
