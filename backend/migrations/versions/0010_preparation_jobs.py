"""Track preparation job leases.

Revision ID: 0010_preparation_jobs
Revises: 0009_collection_dossiers
"""

import sqlalchemy as sa
from alembic import op

revision = "0010_preparation_jobs"
down_revision = "0009_collection_dossiers"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("preparations", sa.Column("job_started_at", sa.DateTime(timezone=True)))
    op.create_index("ix_preparations_job_lease", "preparations", ["status", "job_started_at"])


def downgrade():
    op.drop_index("ix_preparations_job_lease", table_name="preparations")
    op.drop_column("preparations", "job_started_at")
