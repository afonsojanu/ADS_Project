"""Modelo inicial de datasets e coleções"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "collections",
        sa.Column("owner_id", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=256), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_collections_owner_id"), "collections", ["owner_id"], unique=False)
    op.create_table(
        "datasets",
        sa.Column("title", sa.String(length=2000), nullable=False),
        sa.Column("description", sa.String(), nullable=True),
        sa.Column("doi", sa.String(length=512), nullable=True),
        sa.Column("version", sa.String(length=256), nullable=True),
        sa.Column("authors", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("subjects", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("license", sa.String(length=512), nullable=True),
        sa.Column("access", sa.String(length=128), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_datasets_doi"), "datasets", ["doi"], unique=False)
    op.create_table(
        "repositories",
        sa.Column("external_id", sa.String(length=256), nullable=True),
        sa.Column("name", sa.String(length=2000), nullable=False),
        sa.Column("url", sa.String(), nullable=False),
        sa.Column("subjects", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("access_policy", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("external_id"),
    )
    op.create_table(
        "annotations",
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.String(length=64), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("task", sa.String(length=256), nullable=True),
        sa.Column("target_column", sa.String(length=256), nullable=True),
        sa.Column("fields", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("labels", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("authorship", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("limitations", sa.String(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("version > 0", name="ck_annotation_version"),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", "owner_id", "version", name="uq_annotation_version"),
    )
    op.create_index(op.f("ix_annotations_dataset_id"), "annotations", ["dataset_id"], unique=False)
    op.create_index(op.f("ix_annotations_owner_id"), "annotations", ["owner_id"], unique=False)
    op.create_table(
        "collection_items",
        sa.Column("collection_id", sa.Uuid(), nullable=False),
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("note", sa.String(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["collection_id"], ["collections.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("collection_id", "dataset_id"),
    )
    op.create_table(
        "distributions",
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("external_id", sa.String(length=512), nullable=True),
        sa.Column("name", sa.String(length=2000), nullable=False),
        sa.Column("url", sa.String(), nullable=False),
        sa.Column("format", sa.String(length=256), nullable=True),
        sa.Column("size_bytes", sa.BigInteger(), nullable=True),
        sa.Column("checksum", sa.String(length=256), nullable=True),
        sa.Column("access", sa.String(length=128), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("size_bytes IS NULL OR size_bytes >= 0", name="ck_file_size"),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_distributions_dataset_id"), "distributions", ["dataset_id"], unique=False
    )
    op.create_table(
        "relations",
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("target_identifier", sa.String(length=512), nullable=False),
        sa.Column("kind", sa.String(length=256), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("evidence", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "dataset_id", "target_identifier", "kind", "source", name="uq_relation"
        ),
    )
    op.create_index(op.f("ix_relations_dataset_id"), "relations", ["dataset_id"], unique=False)
    op.create_table(
        "source_references",
        sa.Column("dataset_id", sa.Uuid(), nullable=False),
        sa.Column("repository_id", sa.Uuid(), nullable=True),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("external_id", sa.String(length=512), nullable=False),
        sa.Column("url", sa.String(), nullable=False),
        sa.Column("original_metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "retrieved_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["dataset_id"], ["datasets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["repository_id"], ["repositories.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("source", "external_id", name="uq_source_external_id"),
    )
    op.create_index(
        op.f("ix_source_references_dataset_id"), "source_references", ["dataset_id"], unique=False
    )
    op.create_table(
        "preparations",
        sa.Column("owner_id", sa.String(length=64), nullable=False),
        sa.Column("collection_id", sa.Uuid(), nullable=True),
        sa.Column("distribution_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("parameters", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("provenance", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("original_path", sa.String(), nullable=True),
        sa.Column("output_path", sa.String(), nullable=True),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('queued','profiled','running','completed','failed','expired')",
            name="ck_preparation_status",
        ),
        sa.ForeignKeyConstraint(["collection_id"], ["collections.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["distribution_id"], ["distributions.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_preparations_expires_at"), "preparations", ["expires_at"], unique=False
    )
    op.create_index(op.f("ix_preparations_owner_id"), "preparations", ["owner_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_preparations_owner_id"), table_name="preparations")
    op.drop_index(op.f("ix_preparations_expires_at"), table_name="preparations")
    op.drop_table("preparations")
    op.drop_index(op.f("ix_source_references_dataset_id"), table_name="source_references")
    op.drop_table("source_references")
    op.drop_index(op.f("ix_relations_dataset_id"), table_name="relations")
    op.drop_table("relations")
    op.drop_index(op.f("ix_distributions_dataset_id"), table_name="distributions")
    op.drop_table("distributions")
    op.drop_table("collection_items")
    op.drop_index(op.f("ix_annotations_owner_id"), table_name="annotations")
    op.drop_index(op.f("ix_annotations_dataset_id"), table_name="annotations")
    op.drop_table("annotations")
    op.drop_table("repositories")
    op.drop_index(op.f("ix_datasets_doi"), table_name="datasets")
    op.drop_table("datasets")
    op.drop_index(op.f("ix_collections_owner_id"), table_name="collections")
    op.drop_table("collections")
