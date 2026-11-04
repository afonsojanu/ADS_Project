"""Índices imutáveis de pesquisas guardadas nas coleções."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005_search_history"
down_revision = "0004_preparation_annotations"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "search_history",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "collection_id",
            sa.Uuid(),
            sa.ForeignKey("collections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("snapshot", postgresql.JSONB(), nullable=False),
        sa.Column("receipt_digest", sa.String(64), nullable=False),
        sa.UniqueConstraint("collection_id", "receipt_digest", name="uq_history_receipt"),
    )
    op.create_index("ix_search_history_collection_id", "search_history", ["collection_id"])


def downgrade():
    op.drop_index("ix_search_history_collection_id", "search_history")
    op.drop_table("search_history")
