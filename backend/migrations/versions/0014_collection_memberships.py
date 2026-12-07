"""Allow account holders to view explicitly shared collections."""

import sqlalchemy as sa
from alembic import op

revision = "0014_collection_memberships"
down_revision = "0013_item_revisions"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "collection_memberships",
        sa.Column(
            "collection_id",
            sa.UUID(),
            sa.ForeignKey("collections.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "account_id",
            sa.UUID(),
            sa.ForeignKey("accounts.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("role", sa.String(16), nullable=False, server_default="viewer"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.CheckConstraint("role = 'viewer'", name="ck_collection_membership_role"),
    )
    op.create_index(
        "ix_collection_memberships_account_id", "collection_memberships", ["account_id"]
    )


def downgrade():
    op.drop_index("ix_collection_memberships_account_id")
    op.drop_table("collection_memberships")
