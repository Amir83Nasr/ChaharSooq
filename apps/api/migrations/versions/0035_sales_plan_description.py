"""Add an admin description to sales plans.

A free-text note the admin can attach to a sale type (for example the terms
explained to the customer). Local like the other plan settings, so the catalog
sync never overwrites it.

Revision ID: 0035_sales_plan_description
Revises: 0034_sales_plan_settings
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0035_sales_plan_description"
down_revision: str | None = "0034_sales_plan_settings"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sale_types", sa.Column("description", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("sale_types", "description")
