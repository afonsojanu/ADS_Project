"""Record research decisions alongside saved references."""

import sqlalchemy as sa
from alembic import op

revision = "0012_collection_decisions"
down_revision = "0011_discovery_cache"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "collection_items",
        sa.Column("decision", sa.String(16), nullable=False, server_default="review"),
    )
    op.add_column(
        "collection_items",
        sa.Column("decision_reason", sa.String(2000), nullable=True),
    )
    op.create_check_constraint(
        "ck_collection_item_decision",
        "collection_items",
        "decision IN ('review', 'candidate', 'excluded') "
        "AND (decision <> 'excluded' OR decision_reason IS NOT NULL)",
    )


def downgrade():
    op.drop_constraint("ck_collection_item_decision", "collection_items", type_="check")
    op.drop_column("collection_items", "decision_reason")
    op.drop_column("collection_items", "decision")
