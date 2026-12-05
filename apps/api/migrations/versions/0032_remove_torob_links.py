"""Remove Torob competitor links now that the store is unsupported.

Torob support was removed from the parser, validation, per-section link slots,
and the market filters (ADR 047). Its stored listings would fail the narrowed
store type and have no successor, so the rows and their price observations are
deleted here; the schema itself does not change.

Revision ID: 0032_remove_torob_links
Revises: 0031_competitor_size
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0032_remove_torob_links"
down_revision: str | None = "0031_competitor_size"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "DELETE FROM competitor_price_observations WHERE listing_id IN "
        "(SELECT id FROM competitor_listings WHERE store = 'torob')"
    )
    op.execute("DELETE FROM competitor_listings WHERE store = 'torob'")


def downgrade() -> None:
    # Deleted links and observations cannot be restored.
    pass
