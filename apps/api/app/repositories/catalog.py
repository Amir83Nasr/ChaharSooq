"""Catalog repositories — direct Category and SaleType queries."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Category, Product, SaleType


class CategoryRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list(self) -> list[Category]:
        return list(self._session.execute(select(Category).order_by(Category.name)).scalars().all())

    def get(self, category_id: int) -> Category | None:
        return self._session.get(Category, category_id)

    def add(self, category: Category) -> Category:
        self._session.add(category)
        self._session.flush()
        return category

    def product_count(self, category_id: int) -> int:
        return self._session.execute(
            select(func.count()).select_from(Product).where(Product.category_id == category_id)
        ).scalar_one()

    def delete(self, category: Category) -> None:
        self._session.delete(category)


class SaleTypeRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list(self) -> list[SaleType]:
        return list(self._session.execute(select(SaleType).order_by(SaleType.id)).scalars().all())

    def get(self, sale_type_id: int) -> SaleType | None:
        return self._session.get(SaleType, sale_type_id)

    def upsert(self, rows: list[SaleType]) -> None:
        """Replace the Parsina reference set; local plan settings survive a re-sync.

        Parsina owns the list itself: a row it no longer reports is stale (for
        example the same plan saved under an older id) and would otherwise
        linger beside its replacement as a duplicate.
        """
        ids = {row.id for row in rows}
        existing = {
            row.id: row
            for row in self._session.execute(select(SaleType).where(SaleType.id.in_(ids))).scalars()
        }
        for row in rows:
            current = existing.get(row.id)
            if current is None:
                self._session.add(row)
                continue
            current.code = row.code
            current.title = row.title
            current.synced_at = row.synced_at

        stale = self._session.execute(select(SaleType).where(SaleType.id.not_in(ids)))
        for row in stale.scalars():
            self._session.delete(row)

    def update_plan(
        self,
        sale_type: SaleType,
        *,
        prepayment_percent: int | None,
        installment_count: int | None,
        is_active: bool,
        description: str | None,
    ) -> None:
        sale_type.prepayment_percent = prepayment_percent
        sale_type.installment_count = installment_count
        sale_type.is_active = is_active
        sale_type.description = description
        self._session.flush()
