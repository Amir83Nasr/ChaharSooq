"""Add local installment settings to Parsina sale types.

Sale types are the shop's sales plans (نقدی، ۳ ماهه، …). Parsina supplies the
identity and title; prepayment, installment count, and the active flag are
Charsooq's own configuration, so the catalog sync must not overwrite them.

Revision ID: 0034_sales_plan_settings
Revises: 0033_sale_types
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import context, op

revision: str = "0034_sales_plan_settings"
down_revision: str | None = "0033_sale_types"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sale_types", sa.Column("prepayment_percent", sa.Integer(), nullable=True))
    op.add_column("sale_types", sa.Column("installment_count", sa.Integer(), nullable=True))
    op.add_column(
        "sale_types",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    # Mirror 0027: SQLite cannot alter a server default in place, and offline
    # SQL must stay dialect-neutral.
    if context.is_offline_mode() or op.get_bind().dialect.name != "sqlite":
        op.alter_column("sale_types", "is_active", server_default=None)
    else:
        with op.batch_alter_table("sale_types") as batch_op:
            batch_op.alter_column("is_active", server_default=None)


def downgrade() -> None:
    if context.is_offline_mode() or op.get_bind().dialect.name != "sqlite":
        op.drop_column("sale_types", "is_active")
        op.drop_column("sale_types", "installment_count")
        op.drop_column("sale_types", "prepayment_percent")
    else:
        with op.batch_alter_table("sale_types") as batch_op:
            batch_op.drop_column("is_active")
            batch_op.drop_column("installment_count")
            batch_op.drop_column("prepayment_percent")
