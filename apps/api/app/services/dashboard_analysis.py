"""Daily AI analysis context — bounded, privacy-safe dashboard aggregates.

The client names no prompt and injects no data. This service builds the JSON
context from the same aggregates the dashboard shows: catalog counters, the
7-day sale/purchase activity, and the largest fresh competitor price gaps.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from app.services.cardex import jalali_date
from app.services.dashboard import DashboardService
from app.services.dashboard_activity import DashboardActivityService
from app.services.settings import SettingsService

ANALYSIS_PERIOD = "7_days"


class DashboardAnalysisService:
    def __init__(self, session: Session) -> None:
        self._session = session

    def build(self) -> dict[str, Any]:
        settings = SettingsService(self._session)
        dashboard = DashboardService(self._session)
        overview = dashboard.overview(low_stock_threshold=settings.get_threshold())
        activity = DashboardActivityService(self._session).get(period=ANALYSIS_PERIOD)
        gaps = dashboard.competitor_gaps(limit=5)
        return {
            "context_version": 1,
            "generated_at": datetime.now(UTC).isoformat(),
            "activity": {
                "period": {
                    "from": jalali_date(activity.from_date),
                    "to": jalali_date(activity.to_date),
                    "label": next(
                        (
                            period.label
                            for period in activity.periods
                            if period.key == activity.period
                        ),
                        activity.period,
                    ),
                },
                "configured": activity.configured,
                "sale_total": activity.sale_total,
                "purchase_total": activity.purchase_total,
                "daily": [
                    {
                        "date": jalali_date(point.date),
                        "sale": point.sale,
                        "purchase": point.purchase,
                    }
                    for point in activity.series
                ],
                "categories": [
                    {
                        "section": item.top_group,
                        "amount": item.amount,
                        "percent": item.percent,
                    }
                    for item in activity.categories
                ],
                "categories_partial": activity.categories_partial,
            },
            "catalog": {
                "total": overview.total,
                "in_stock": overview.in_stock,
                "low_stock": overview.low,
                "out_of_stock": overview.out,
                "stock_value": overview.stock_value,
                "low_stock_threshold": settings.get_threshold(),
                "price_alerts": overview.price_alerts,
                "price_alert_percent": overview.price_alert_percent,
            },
            "competitor_gaps": [
                {
                    "name": gap.name,
                    "our_price": gap.our_price,
                    "competitor_price": gap.competitor_price,
                    "competitor_store": gap.competitor_store,
                    "diff_percent": gap.diff_percent,
                }
                for gap in gaps
            ],
            "data_quality": {
                "activity_configured": activity.configured,
                "activity_categories_partial": activity.categories_partial,
                "currency": "Toman",
            },
        }
