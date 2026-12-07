from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    LargeBinary,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Identity:
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AnonymousSession(Base):
    __tablename__ = "anonymous_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class DiscoveryCache(Base):
    __tablename__ = "discovery_cache"

    key_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    source: Mapped[str] = mapped_column(String(32))
    payload: Mapped[dict] = mapped_column(JSONB)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class Dataset(Identity, Base):
    __tablename__ = "datasets"

    title: Mapped[str] = mapped_column(String(2000))
    description: Mapped[str | None]
    doi: Mapped[str | None] = mapped_column(String(512), index=True)
    version: Mapped[str | None] = mapped_column(String(256))
    authors: Mapped[list] = mapped_column(JSONB, default=list)
    subjects: Mapped[list] = mapped_column(JSONB, default=list)
    license: Mapped[str | None] = mapped_column(String(512))
    access: Mapped[str | None] = mapped_column(String(128))


class Repository(Identity, Base):
    __tablename__ = "repositories"

    external_id: Mapped[str | None] = mapped_column(String(256), unique=True)
    name: Mapped[str] = mapped_column(String(2000))
    url: Mapped[str]
    subjects: Mapped[list] = mapped_column(JSONB, default=list)
    access_policy: Mapped[dict] = mapped_column(JSONB, default=dict)


class SourceReference(Identity, Base):
    __tablename__ = "source_references"
    __table_args__ = (UniqueConstraint("source", "external_id", name="uq_source_external_id"),)

    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), index=True
    )
    repository_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("repositories.id", ondelete="SET NULL")
    )
    source: Mapped[str] = mapped_column(String(32))
    external_id: Mapped[str] = mapped_column(String(512))
    url: Mapped[str]
    original_metadata: Mapped[dict] = mapped_column(JSONB)
    retrieved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Distribution(Identity, Base):
    __tablename__ = "distributions"
    __table_args__ = (
        CheckConstraint("size_bytes IS NULL OR size_bytes >= 0", name="ck_file_size"),
    )

    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), index=True
    )
    external_id: Mapped[str | None] = mapped_column(String(512))
    name: Mapped[str] = mapped_column(String(2000))
    url: Mapped[str]
    format: Mapped[str | None] = mapped_column(String(256))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    checksum: Mapped[str | None] = mapped_column(String(256))
    access: Mapped[str | None] = mapped_column(String(128))


class Collection(Identity, Base):
    __tablename__ = "collections"

    owner_id: Mapped[str] = mapped_column(String(64), index=True)
    name: Mapped[str] = mapped_column(String(256))
    description: Mapped[str | None] = mapped_column(String(2000))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class CollectionItem(Base):
    __tablename__ = "collection_items"

    collection_id: Mapped[UUID] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), primary_key=True
    )
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), primary_key=True
    )
    note: Mapped[str | None]
    tags: Mapped[list] = mapped_column(JSONB, default=list)
    decision: Mapped[str] = mapped_column(String(16), default="review")
    decision_reason: Mapped[str | None] = mapped_column(String(2000))
    metadata_override: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CollectionItemRevision(Identity, Base):
    __tablename__ = "collection_item_revisions"

    collection_id: Mapped[UUID] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), index=True
    )
    dataset_id: Mapped[UUID] = mapped_column(ForeignKey("datasets.id", ondelete="CASCADE"))
    actor_owner_id: Mapped[str] = mapped_column(String(64))
    before: Mapped[dict] = mapped_column(JSONB)
    after: Mapped[dict] = mapped_column(JSONB)


class CollectionMembership(Base):
    __tablename__ = "collection_memberships"

    collection_id: Mapped[UUID] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), primary_key=True
    )
    account_id: Mapped[UUID] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    role: Mapped[str] = mapped_column(String(16), default="viewer")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Relation(Identity, Base):
    __tablename__ = "relations"
    __table_args__ = (
        UniqueConstraint("dataset_id", "target_identifier", "kind", "source", name="uq_relation"),
    )

    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), index=True
    )
    target_identifier: Mapped[str] = mapped_column(String(512))
    kind: Mapped[str] = mapped_column(String(256))
    source: Mapped[str] = mapped_column(String(32))
    evidence: Mapped[dict] = mapped_column(JSONB, default=dict)


class Preparation(Identity, Base):
    __tablename__ = "preparations"
    __table_args__ = (
        Index("ix_preparations_job_lease", "status", "job_started_at"),
        CheckConstraint(
            "status IN ('queued','profiled','running','completed','failed','expired')",
            name="ck_preparation_status",
        ),
    )

    owner_id: Mapped[str] = mapped_column(String(64), index=True)
    collection_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("collections.id", ondelete="SET NULL")
    )
    distribution_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("distributions.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String(32), default="queued")
    parameters: Mapped[dict] = mapped_column(JSONB, default=dict)
    provenance: Mapped[dict] = mapped_column(JSONB, default=dict)
    original_path: Mapped[str | None]
    output_path: Mapped[str | None]
    error_code: Mapped[str | None] = mapped_column(String(64))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    job_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)


class Annotation(Identity, Base):
    __tablename__ = "annotations"
    __table_args__ = (
        UniqueConstraint("dataset_id", "owner_id", "version", name="uq_annotation_version"),
        CheckConstraint("version > 0", name="ck_annotation_version"),
    )

    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), index=True
    )
    owner_id: Mapped[str] = mapped_column(String(64), index=True)
    version: Mapped[int] = mapped_column(default=1)
    task: Mapped[str | None] = mapped_column(String(256))
    target_column: Mapped[str | None] = mapped_column(String(256))
    fields: Mapped[list] = mapped_column(JSONB, default=list)
    labels: Mapped[dict] = mapped_column(JSONB, default=dict)
    authorship: Mapped[dict] = mapped_column(JSONB, default=dict)
    limitations: Mapped[str | None]


class PreparationAsset(Base):
    __tablename__ = "preparation_assets"
    preparation_id: Mapped[UUID] = mapped_column(
        ForeignKey("preparations.id", ondelete="CASCADE"), primary_key=True
    )
    kind: Mapped[str] = mapped_column(String(32), primary_key=True)
    content: Mapped[bytes] = mapped_column(LargeBinary)


class PreparationAnnotation(Base):
    __tablename__ = "preparation_annotations"
    preparation_id: Mapped[UUID] = mapped_column(
        ForeignKey("preparations.id", ondelete="CASCADE"), primary_key=True
    )
    version: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class SearchHistory(Identity, Base):
    __tablename__ = "search_history"
    collection_id: Mapped[UUID] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), index=True
    )
    snapshot: Mapped[dict] = mapped_column(JSONB)
    receipt_digest: Mapped[str] = mapped_column(String(64))
    __table_args__ = (
        UniqueConstraint("collection_id", "receipt_digest", name="uq_history_receipt"),
    )


class PreparationReview(Base):
    __tablename__ = "preparation_reviews"
    preparation_id: Mapped[UUID] = mapped_column(
        ForeignKey("preparations.id", ondelete="CASCADE"), primary_key=True
    )
    version: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    __table_args__ = (CheckConstraint("version > 0 AND version <= 20", name="ck_review_version"),)


class Account(Identity, Base):
    __tablename__ = "accounts"

    owner_id: Mapped[str] = mapped_column(String(64), unique=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    username: Mapped[str | None] = mapped_column(String(30))
    __table_args__ = (Index("uq_accounts_username_lower", func.lower(username), unique=True),)
    password_hash: Mapped[str] = mapped_column(String(512))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AccountSession(Base):
    __tablename__ = "account_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[UUID] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class AccountToken(Base):
    __tablename__ = "account_tokens"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[UUID] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), index=True
    )
    purpose: Mapped[str] = mapped_column(String(16))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class MailOutbox(Identity, Base):
    __tablename__ = "mail_outbox"

    recipient: Mapped[str] = mapped_column(String(254))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str]
    attempts: Mapped[int] = mapped_column(default=0)
    next_attempt_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class AuthThrottle(Base):
    __tablename__ = "auth_throttle"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    attempts: Mapped[int]
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
