"""Decisões humanas versionadas sobre recomendações de preparação."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0006_preparation_reviews"
down_revision = "0005_search_history"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "preparation_reviews",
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
        sa.CheckConstraint("version > 0 AND version <= 20", name="ck_review_version"),
    )


def downgrade():
    op.drop_table("preparation_reviews")
