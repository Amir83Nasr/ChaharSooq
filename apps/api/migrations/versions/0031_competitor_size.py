"""Store the chosen DigiFresh carpet size and its size options.

DigiFresh prices one URL per size, so a carpet link needs to remember which
size it tracks (ADR 046). The last successful check also stores the page's
options so the panel can render a size selector without another request.

Revision ID: 0031_competitor_size
Revises: 0030_ai_single_model
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0031_competitor_size"
down_revision: str | None = "0030_ai_single_model"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "competitor_listings",
        sa.Column("size_label", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "competitor_listings",
        sa.Column("size_options", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("competitor_listings", "size_options")
    op.drop_column("competitor_listings", "size_label")
