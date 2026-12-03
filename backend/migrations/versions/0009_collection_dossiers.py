"""Notas e etiquetas dos dossiês de investigação."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0009_collection_dossiers"
down_revision = "0008_direct_registration"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("collections", sa.Column("description", sa.String(2000), nullable=True))
    op.add_column(
        "collection_items",
        sa.Column("tags", postgresql.JSONB(), nullable=False, server_default="[]"),
    )


def downgrade():
    op.drop_column("collection_items", "tags")
    op.drop_column("collections", "description")
