"""Persist bounded metadata search results for source outages."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0011_discovery_cache"
down_revision = "0010_preparation_jobs"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "discovery_cache",
        sa.Column("key_hash", sa.String(64), primary_key=True),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_discovery_cache_fetched_at", "discovery_cache", ["fetched_at"])


def downgrade():
    op.drop_index("ix_discovery_cache_fetched_at", table_name="discovery_cache")
    op.drop_table("discovery_cache")
