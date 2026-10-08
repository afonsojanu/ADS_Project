"""Sessões anónimas com expiração verificada no servidor."""

import sqlalchemy as sa
from alembic import op

revision = "0002_anonymous_sessions"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "anonymous_sessions",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_anonymous_sessions_expires_at", "anonymous_sessions", ["expires_at"])


def downgrade():
    op.drop_table("anonymous_sessions")
