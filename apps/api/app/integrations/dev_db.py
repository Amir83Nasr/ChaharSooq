"""Dev-database commodity source — production sync simulation without Parsina.

When `DEV_DATABASE_URL` is set, production builds this source instead of the
live Parsina client: the "به‌روزرسانی از پارسینا" button (and the scheduler)
copies the dev product mirror into the prod database through the exact same
`ProductSyncService` validation/apply path. No network, no credentials.

Only active dev rows are listed, so a product deactivated or removed in dev
deactivates the prod mirror on the next run — the same rule a complete
Parsina listing enforces. Connection strings never appear in errors/logs.
"""

from __future__ import annotations

import logging
from typing import Any, Literal

from sqlalchemy import create_engine, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.integrations.parsina import SaleTypeRow
from app.models.catalog import Product

log = logging.getLogger("charsooq")

# The dev mirror stores toman (ADR 003); raw Parsina-shaped rows are rials.
# `_to_raw` therefore scales prices back up so the sync converts exactly once.
RIALS_PER_TOMAN = 10


class DevDbSourceError(Exception):
    """The dev database is unreachable or returned an unusable catalog."""


class DevDatabaseCommoditySource:
    """Read the dev product mirror on demand; the prod sync treats it as complete."""

    def __init__(self, url: str) -> None:
        self._url = url.strip()

    @property
    def label(self) -> Literal["dev"]:
        return "dev"

    @property
    def is_configured(self) -> bool:
        return bool(self._url)

    @property
    def is_full_catalog(self) -> bool:
        # Mirrors the complete active dev catalog (see module docstring).
        return True

    def sale_types(self) -> list[SaleTypeRow]:
        # The dev catalog has no sale-type reference rows; products still carry
        # their own `sale_type_id` through `_to_raw`.
        return []

    def fetch(self) -> tuple[list[dict[str, Any]], int | None, dict[int, str]]:
        """Raw Parsina-shaped rows + reported total + unit titles."""
        if not self._url:
            raise DevDbSourceError("آدرس دیتابیس dev تنظیم نشده است")
        try:
            if self._url.startswith("sqlite"):
                engine = create_engine(
                    self._url,
                    poolclass=StaticPool,
                    connect_args={"check_same_thread": False},
                )
            else:
                engine = create_engine(self._url, pool_pre_ping=True)
            with Session(engine) as session:
                products = list(
                    session.execute(select(Product).where(Product.is_active.is_(True))).scalars()
                )
        except SQLAlchemyError as exc:
            raise DevDbSourceError("اتصال به دیتابیس dev برقرار نشد") from exc
        except (OSError, ValueError) as exc:
            raise DevDbSourceError("اتصال به دیتابیس dev برقرار نشد") from exc
        finally:
            try:
                engine.dispose()  # type: ignore[possibly-undefined]
            except Exception:  # noqa: BLE001 — dispose must not mask fetch errors
                log.warning("dev-db engine dispose failed", exc_info=True)

        rows: list[dict[str, Any]] = [_to_raw(p) for p in products]
        return rows, len(rows), _unit_titles(products)


def _to_rials(value: Any) -> Any:
    """Re-express a stored toman amount as the rial value Parsina would send."""
    if value is None:
        return None
    return value * RIALS_PER_TOMAN


def _to_raw(product: Product) -> dict[str, Any]:
    """Map one dev mirror row back to the Parsina `/Commodity` field shape.

    All prices are written to this row in rials because the sync applies the
    single rial → toman conversion before storing them again.
    """
    good_id = product.external_id if product.external_id is not None else product.id
    return {
        "goodId": good_id,
        "goodCode": product.sku,
        "goodName": product.name,
        "mainGroup": product.main_group_id,
        "subGroup": product.sub_group_id,
        "mainGroupName": product.main_group_name,
        "subGroupName": product.sub_group_name,
        "countUnit": product.unit_id,
        "weight": product.weight,
        "khas": product.is_special,
        "salePackPrice": _to_rials(product.sale_pack_price),
        "saleBoxPrice": _to_rials(product.sale_box_price),
        "usePrice": _to_rials(product.use_price),
        "discount": product.discount,
        "extra": product.extra,
        "numberInBox": product.number_in_box,
        "numberInPack": product.number_in_pack,
        "buyPrice": _to_rials(product.buy_price),
        "salePrice": _to_rials(product.price),
        "remain": product.stock,
        "wareRemain": product.ware_remain,
        "saleTypeId": product.sale_type_id,
    }


def _unit_titles(products: list[Product]) -> dict[int, str]:
    """Mirror the Parsina units call from the unit names stored in dev.

    A row with no resolved title is left out: inventing «عدد» would silently
    mislabel whatever unit the dev product actually uses.
    """
    titles: dict[int, str] = {}
    for product in products:
        if product.unit_id is not None and product.unit_name:
            titles[product.unit_id] = product.unit_name
    return titles
