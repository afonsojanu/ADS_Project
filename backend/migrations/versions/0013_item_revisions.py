"""Preserve changes to research decisions and notes."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0013_item_revisions"
down_revision = "0012_collection_decisions"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "collection_item_revisions",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column(
            "collection_id",
            sa.UUID(),
            sa.ForeignKey("collections.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "dataset_id",
            sa.UUID(),
            sa.ForeignKey("datasets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("actor_owner_id", sa.String(64), nullable=False),
        sa.Column("before", postgresql.JSONB(), nullable=False),
        sa.Column("after", postgresql.JSONB(), nullable=False),
    )
    op.create_index(
        "ix_collection_item_revisions_collection_id", "collection_item_revisions", ["collection_id"]
    )


def downgrade():
    op.drop_index("ix_collection_item_revisions_collection_id")
    op.drop_table("collection_item_revisions")
