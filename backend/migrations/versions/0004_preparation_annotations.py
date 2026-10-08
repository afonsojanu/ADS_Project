"""Histórico de anotações das preparações."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0004_preparation_annotations"
down_revision = "0003_preparation_assets"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "preparation_annotations",
        sa.Column(
            "preparation_id",
            sa.Uuid(),
            sa.ForeignKey("preparations.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("version", sa.Integer(), primary_key=True),
        sa.Column("content", postgresql.JSONB(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )


def downgrade():
    op.drop_table("preparation_annotations")
