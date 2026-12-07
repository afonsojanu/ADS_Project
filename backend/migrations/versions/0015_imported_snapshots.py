"""Keep imported metadata private to its collection."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0015_imported_snapshots"
down_revision = "0014_collection_memberships"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "collection_items", sa.Column("metadata_override", postgresql.JSONB(), nullable=True)
    )
    op.alter_column("collection_item_revisions", "created_at", nullable=False)
    op.alter_column("collection_memberships", "created_at", nullable=False)


def downgrade():
    op.alter_column("collection_memberships", "created_at", nullable=True)
    op.alter_column("collection_item_revisions", "created_at", nullable=True)
    op.drop_column("collection_items", "metadata_override")
