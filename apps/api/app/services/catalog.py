"""Catalog services — thin wrappers over the catalog repositories."""

from __future__ import annotations

from typing import Literal

from sqlalchemy.orm import Session

from app.models import Category, SaleType
from app.repositories import CategoryRepository, SaleTypeRepository
from app.schemas import CategoryIn, SaleTypeUpdate


class CategoryService:
    def __init__(self, session: Session) -> None:
        self._repos = CategoryRepository(session)

    def list(self) -> list[Category]:
        return self._repos.list()

    def create(self, payload: CategoryIn) -> Category:
        return self._repos.add(Category(name=payload.name.strip()))

    def delete(self, category_id: int) -> Category | None | Literal["in_use"]:
        """Return None when missing, "in_use" when products reference it."""
        category = self._repos.get(category_id)
        if category is None:
            return None
        if self._repos.product_count(category_id) > 0:
            return "in_use"
        self._repos.delete(category)
        return category


class SaleTypeService:
    def __init__(self, session: Session) -> None:
        self._repos = SaleTypeRepository(session)

    def list(self) -> list[SaleType]:
        return self._repos.list()

    def update(self, sale_type_id: int, payload: SaleTypeUpdate) -> SaleType | None:
        """Apply the provided plan settings; unknown sale types return None."""
        sale_type = self._repos.get(sale_type_id)
        if sale_type is None:
            return None
        values = payload.model_dump(exclude_unset=True)
        self._repos.update_plan(
            sale_type,
            prepayment_percent=values.get("prepayment_percent", sale_type.prepayment_percent),
            installment_count=values.get("installment_count", sale_type.installment_count),
            is_active=values.get("is_active", sale_type.is_active),
            description=values.get("description", sale_type.description),
        )
        return sale_type
