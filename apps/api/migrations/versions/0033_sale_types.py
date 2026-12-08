"""Store Parsina sale types and the sale type each product price belongs to.

`GET /BaseInfo/SaleTypes` returns the sale-type reference rows (id, code,
title); the catalog sync refreshes them. Products gain `sale_type_id` so the
stored price records the price tier it was fetched under.

Revision ID: 0033_sale_types
Revises: 0032_remove_torob_links
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0033_sale_types"
down_revision: str | None = "0032_remove_torob_links"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "sale_types",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("synced_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.add_column("products", sa.Column("sale_type_id", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("products", "sale_type_id")
    op.drop_table("sale_types")
