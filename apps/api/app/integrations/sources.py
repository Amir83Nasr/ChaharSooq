"""Commodity sources — live Parsina in production, saved fixtures elsewhere.

Development reads the local CSV/JSON export; Staging reads the fixtures
bundled with the API. `ProductSyncService` only depends on this small
protocol, so validation, locking, and apply rules stay identical regardless
of where the rows came from.
When `DEV_DATABASE_URL` is set, production syncs from the dev database
instead of Parsina (button + scheduler simulation, see `dev_db.py`).
"""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Any, Literal, Protocol

from app.core.config import ParsinaSettings, Settings
from app.integrations.dev_db import DevDatabaseCommoditySource
from app.integrations.parsina import ParsinaClient, ParsinaError, SaleTypeRow
from app.integrations.parsina_csv import CsvCommoditySource

if TYPE_CHECKING:
    from httpx import BaseTransport

SourceLabel = Literal["parsina", "csv", "dev"]


class CommoditySource(Protocol):
    @property
    def label(self) -> SourceLabel: ...

    @property
    def is_configured(self) -> bool: ...

    @property
    def is_full_catalog(self) -> bool:
        """True only when a successful fetch represents the complete sync scope.

        Missing-row deactivation is safe only for a complete listing of the same
        scope; scoped/filtered sources must not trigger global deactivation.
        """
        ...

    def fetch(self) -> tuple[list[Any], int | None, dict[int, str]]: ...

    def sale_types(self) -> list[SaleTypeRow]:
        """Reference rows for the sale-type table; best-effort, may be empty."""
        ...


class ParsinaCommoditySource:
    def __init__(
        self, settings: ParsinaSettings, *, transport: BaseTransport | None = None
    ) -> None:
        self._settings = settings
        self._transport = transport

    @property
    def label(self) -> SourceLabel:
        return "parsina"

    @property
    def is_configured(self) -> bool:
        return self._settings.is_configured

    @property
    def is_full_catalog(self) -> bool:
        # Only the warehouse filter narrows the product set. `Saletype` selects
        # which price tier each row carries (default 1 = نقدی), so it is always
        # present and must not disable missing-row deactivation.
        return self._settings.parsina_ware_id is None

    def fetch(self) -> tuple[list[Any], int | None, dict[int, str]]:
        with ParsinaClient(self._settings, transport=self._transport) as client:
            rows, total = client.commodities()
            units = client.units()
        sale_type_id = self._settings.parsina_sale_type_id
        if sale_type_id is not None:
            # LoadByFilter returned this tier's `salePrice`; stamp the row so
            # the stored price records which sale type it belongs to.
            for row in rows:
                if isinstance(row, dict):
                    row["saleTypeId"] = sale_type_id
        return rows, total, units

    def sale_types(self) -> list[SaleTypeRow]:
        try:
            with ParsinaClient(self._settings, transport=self._transport) as client:
                return client.sale_types()
        except ParsinaError:
            # Reference data only; a failure must not abort the catalog sync.
            return []


def build_commodity_source(
    *,
    app_settings: Settings,
    parsina_settings: ParsinaSettings,
    transport: BaseTransport | None = None,
) -> CommoditySource:
    """Development reads the CSV fixture; production reads Parsina or dev DB.

    The Staging identity reads the saved fixtures bundled with the API, so the
    «به‌روزرسانی از پارسینا» button and the scheduler run the same validation
    and apply path without Parsina credentials. `DEV_DATABASE_URL` switches
    production to the dev-database simulation: the sync button and the
    scheduler copy the dev mirror instead of calling Parsina, with identical
    validation, locking, and status reporting.
    """
    if app_settings.dev_database_url.strip():
        return DevDatabaseCommoditySource(app_settings.dev_database_url)
    fixtures = app_settings.resolved_fixture_dir
    if fixtures is not None:
        return CsvCommoditySource(fixtures / "products.json")
    if app_settings.app_env == "development":
        return CsvCommoditySource(Path(app_settings.products_csv_path))
    return ParsinaCommoditySource(parsina_settings, transport=transport)
