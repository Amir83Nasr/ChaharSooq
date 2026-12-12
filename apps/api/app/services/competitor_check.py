"""Shared competitor row refresh — single place for fetch + row mutation.

Both the manual per-listing check (``CompetitorService``) and the bulk
background refresh (``CompetitorSyncService``) apply the same rule: record
``last_checked_at``, map ``PriceFetchError`` to a row status, otherwise store
the fetched price/currency/stock. Keeping it here avoids the two services
drifting apart.
"""

import json
from datetime import datetime

from app.integrations.competitor_prices import PriceFetchError, fetch_competitor_price
from app.models.competitor import CompetitorListing, CompetitorPriceObservation


def apply_competitor_check(
    row: CompetitorListing, now: datetime, *, use_cache: bool = True
) -> bool:
    """Refresh one row in place; True when the fetch succeeded.

    ``last_checked_at`` is only written when a request was actually attempted.
    A fetch blocked by the store's local cooldown sends nothing, so the row
    stays immediately eligible for a later check instead of being throttled
    by ``CompetitorService.check`` for one full interval.

    ``use_cache=False`` is the manual bulk refresh: it ignores the short-lived
    page cache so the user always sees a fresh price.
    """
    try:
        # A DigiFresh URL prices one size per option. The size chosen in the
        # panel wins; without one, the catalog product name («12متری …»)
        # selects the matching option.
        size_hint: str | None = None
        if row.store == "digifresh":
            if row.size_label:
                size_hint = row.size_label
            elif row.product is not None:
                size_hint = row.product.name
        if size_hint is not None:
            result = fetch_competitor_price(
                row.store, row.url, size_hint=size_hint, use_cache=use_cache
            )
        else:
            result = fetch_competitor_price(row.store, row.url, use_cache=use_cache)
    except PriceFetchError as exc:
        row.status = exc.status
        row.last_error = str(exc)[:500]
        if exc.status != "blocked":
            row.last_checked_at = now
        return False
    row.last_checked_at = now
    observed_at = result.observed_at or now
    row.fetched_price = result.amount
    row.fetched_currency = result.currency
    row.fetched_in_stock = result.in_stock
    row.last_success_at = observed_at
    row.status = "success"
    row.last_error = None
    if result.sizes:
        # Remember the page's options so the panel can offer a size selector.
        row.size_options = json.dumps(
            [
                {
                    "label": item.label,
                    "price": float(item.amount),
                    "selected": item.selected,
                }
                for item in result.sizes
            ]
        )
        if row.size_label is None:
            # Persist which option the product name (or the page default)
            # actually priced, so the selector shows the effective size.
            chosen = next((item for item in result.sizes if item.amount == result.amount), None)
            if chosen is not None:
                row.size_label = chosen.label
    if result.amount is not None and result.currency is not None:
        # One observation per UTC day: repeated checks update today's snapshot
        # instead of flooding the table, while yesterday's row stays available
        # as the daily-change baseline.
        existing = next(
            (
                observation
                for observation in row.price_observations
                if observation.observed_at.date() == observed_at.date()
            ),
            None,
        )
        if existing is not None:
            existing.price = result.amount
            existing.currency = result.currency
            existing.in_stock = result.in_stock
            existing.observed_at = observed_at
        else:
            row.price_observations.append(
                CompetitorPriceObservation(
                    price=result.amount,
                    currency=result.currency,
                    in_stock=result.in_stock,
                    observed_at=observed_at,
                )
            )
    return True
