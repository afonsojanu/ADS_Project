"""Conteúdo privado dos ficheiros de preparação."""

import sqlalchemy as sa
from alembic import op

revision = "0003_preparation_assets"
down_revision = "0002_anonymous_sessions"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "preparation_assets",
        sa.Column(
            "preparation_id",
            sa.Uuid(),
            sa.ForeignKey("preparations.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("kind", sa.String(32), primary_key=True),
        sa.Column("content", sa.LargeBinary(), nullable=False),
    )


def downgrade():
    op.drop_table("preparation_assets")
