"""Deterministic dashboard activity for Development/Staging simulations.

The saved invoice dumps cover only a fixed date range, so the dashboard would
usually be empty locally. This module fabricates daily sale/purchase totals and
a category split from a stable hash of the day and the catalog section weights —
no network, no credentials, and no writes. It is only called by
`DashboardActivityService` for the Development and Staging simulations.
"""

from __future__ import annotations

import hashlib
import random
from collections.abc import Iterator
from datetime import date, timedelta

DAY_SALE_MIN_TOMAN = 80_000_000
DAY_SALE_MAX_TOMAN = 650_000_000
PURCHASE_RATIO = (0.45, 0.8)


def _rng(*parts: object) -> random.Random:
    """Stable random stream for one synthetic dashboard day."""
    digest = hashlib.sha256("|".join(str(part) for part in parts).encode()).digest()
    return random.Random(int.from_bytes(digest[:8], "big"))  # noqa: S311 — demo data


def _days(from_date: date, to_date: date) -> Iterator[date]:
    current = from_date
    while current <= to_date:
        yield current
        current += timedelta(days=1)


def demo_activity(
    *,
    from_date: date,
    to_date: date,
    section_weights: dict[str, int],
) -> tuple[dict[date, int], dict[date, int], dict[str, int]]:
    """Daily sale/purchase totals (Toman) and sale totals per catalog section."""
    sections = list(section_weights)
    sale_by_day: dict[date, int] = {}
    purchase_by_day: dict[date, int] = {}
    category_totals = dict.fromkeys(sections, 0)

    for day in _days(from_date, to_date):
        rng = _rng("dashboard-activity", day.isoformat())
        sale = rng.randint(DAY_SALE_MIN_TOMAN, DAY_SALE_MAX_TOMAN)
        purchase = int(sale * rng.uniform(*PURCHASE_RATIO))
        sale_by_day[day] = sale
        purchase_by_day[day] = purchase

        # Jitter the catalog weights, then rescale so the sections sum to the
        # day's sale total (the chart's percentages add up to 100). A zero-weight
        # section still gets a small share so all four appear in the simulation.
        shares = [max(section_weights[section], 1) * rng.uniform(0.7, 1.3) for section in sections]
        share_total = sum(shares) or 1
        allocated = [int(sale * share / share_total) for share in shares]
        allocated[-1] += sale - sum(allocated)
        for section, amount in zip(sections, allocated, strict=True):
            category_totals[section] += amount

    return sale_by_day, purchase_by_day, category_totals
