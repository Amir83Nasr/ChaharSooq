"""Sale type handlers — Parsina reference rows and local sales-plan settings."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, get_db_readonly, require_admin, require_user
from app.api.openapi import FORBIDDEN, NOT_FOUND, UNAUTHORIZED, VALIDATION_ERROR
from app.models import Admin
from app.schemas import SaleTypeOut, SaleTypeUpdate
from app.services import SaleTypeService

router = APIRouter(tags=["Catalog"], responses={401: UNAUTHORIZED})


@router.get(
    "/sale-types",
    response_model=list[SaleTypeOut],
    summary="List sale types",
    description=(
        "Parsina sale types (نوع فروش) refreshed by the catalog sync, ordered "
        "by id. A product's `sale_type_id` points at one of these rows; each "
        "row also carries the sales-plan terms configured in Charsooq."
    ),
)
def list_sale_types(
    _user: Admin = Depends(require_user),  # noqa: B008
    session: Session = Depends(get_db_readonly),  # noqa: B008
) -> list[SaleTypeOut]:
    return [SaleTypeOut.model_validate(row) for row in SaleTypeService(session).list()]


@router.patch(
    "/sale-types/{sale_type_id}",
    response_model=SaleTypeOut,
    summary="Update a sales plan",
    description=(
        "Sets the local installment terms for one Parsina sale type: prepayment "
        "percent, installment count, and whether the plan is active. Omitted "
        "fields keep their current value. Admin-only; viewers receive `403`."
    ),
    responses={403: FORBIDDEN, 404: NOT_FOUND, 422: VALIDATION_ERROR},
)
def update_sale_type(
    sale_type_id: int,
    payload: SaleTypeUpdate,
    _admin: Admin = Depends(require_admin),  # noqa: B008
    session: Session = Depends(get_db),  # noqa: B008
) -> SaleTypeOut:
    sale_type = SaleTypeService(session).update(sale_type_id, payload)
    if sale_type is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="طرح فروش پیدا نشد",
        )
    return SaleTypeOut.model_validate(sale_type)
