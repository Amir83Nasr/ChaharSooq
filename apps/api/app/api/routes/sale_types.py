"""Sale type handlers — read-only Parsina reference rows."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_readonly, require_user
from app.api.openapi import UNAUTHORIZED
from app.models import Admin
from app.schemas import SaleTypeOut
from app.services import SaleTypeService

router = APIRouter(tags=["Catalog"], responses={401: UNAUTHORIZED})


@router.get(
    "/sale-types",
    response_model=list[SaleTypeOut],
    summary="List sale types",
    description=(
        "Parsina sale types (نوع فروش) refreshed by the catalog sync, ordered "
        "by id. A product's `sale_type_id` points at one of these rows."
    ),
)
def list_sale_types(
    _user: Admin = Depends(require_user),  # noqa: B008
    session: Session = Depends(get_db_readonly),  # noqa: B008
) -> list[SaleTypeOut]:
    return [SaleTypeOut.model_validate(row) for row in SaleTypeService(session).list()]
