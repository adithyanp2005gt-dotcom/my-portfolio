"""Database model for unified CMS key-value JSON documents.

Persists Projects, Skills, Research & Development entries, and Settings in the
configured SQL database (SQLite locally, PostgreSQL in production) so updates
made in the admin dashboard survive restarts and redeploys.
"""

from datetime import datetime, timezone
from sqlmodel import SQLModel, Field
from sqlalchemy import Column, Text


class CMSDocument(SQLModel, table=True):
    """Stores a named CMS collection/object serialized as JSON text."""

    __tablename__ = "cms_documents"

    key: str = Field(primary_key=True, max_length=64, index=True)
    data: str = Field(sa_column=Column(Text, nullable=False))
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=False
    )
