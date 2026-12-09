from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.maintenance_request import MaintenanceRequest
from app.models.property import Property
from app.models.rental_agreement import RentalAgreement
from app.models.tenant import Tenant
from app.models.user import User
from app.routes.common import commit_changes, get_logged_in_user, require_role
from app.schemas.maintenance_request import (
    MaintenanceRequestCreate,
    MaintenanceRequestResponse,
    MaintenanceRequestStatusUpdate
)


router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


def maintenance_response(
    request: MaintenanceRequest,
    agreement: RentalAgreement
) -> dict:
    return {
        "id": request.id,
        "agreement_id": request.agreement_id,
        "property_id": agreement.property_id,
        "tenant_id": agreement.tenant_id,
        "title": request.title,
        "description": request.description,
        "priority": request.priority,
        "status": request.status,
        "created_at": request.created_at,
        "updated_at": request.updated_at
    }


def get_request_or_404(db: Session, request_id: int) -> MaintenanceRequest:
    request = db.query(MaintenanceRequest).filter(
        MaintenanceRequest.id == request_id
    ).first()
    if not request:
        raise HTTPException(
            status_code=404,
            detail="Maintenance request not found"
        )
    return request


def check_request_access(
    db: Session,
    user: User,
    request: MaintenanceRequest
) -> None:
    agreement = request.agreement

    if user.role.role_name == "Admin":
        return

    if user.role.role_name == "Owner":
        property_record = db.query(Property).filter(
            Property.id == agreement.property_id,
            Property.owner_id == user.id
        ).first()
        if property_record:
            return

    if user.role.role_name == "Tenant":
        tenant = db.query(Tenant).filter(
            Tenant.id == agreement.tenant_id,
            Tenant.user_id == user.id
        ).first()
        if tenant:
            return

    raise HTTPException(
        status_code=403,
        detail="You cannot access this maintenance request"
    )


@router.post(
    "/",
    response_model=MaintenanceRequestResponse,
    status_code=201
)
def create_maintenance_request(
    request_data: MaintenanceRequestCreate,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Tenant")

    tenant = db.query(Tenant).filter(Tenant.user_id == user.id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant profile not found")

    today = date.today()
    agreement = db.query(RentalAgreement).filter(
        RentalAgreement.id == request_data.agreement_id,
        RentalAgreement.tenant_id == tenant.id,
        RentalAgreement.status == "Active",
        RentalAgreement.start_date <= today,
        RentalAgreement.end_date >= today
    ).first()
    if not agreement:
        raise HTTPException(
            status_code=404,
            detail="An active rental agreement for this tenant was not found"
        )

    maintenance_request = MaintenanceRequest(
        agreement_id=agreement.id,
        title=request_data.title.strip(),
        description=request_data.description.strip(),
        priority=request_data.priority,
        status="Submitted"
    )
    if not maintenance_request.title or not maintenance_request.description:
        raise HTTPException(
            status_code=422,
            detail="Title and description cannot contain only whitespace"
        )

    db.add(maintenance_request)
    commit_changes(db, "Unable to create maintenance request")
    db.refresh(maintenance_request)

    return maintenance_response(maintenance_request, agreement)


@router.get("/my", response_model=list[MaintenanceRequestResponse])
def list_my_maintenance_requests(
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Tenant")

    tenant = db.query(Tenant).filter(Tenant.user_id == user.id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant profile not found")

    requests = db.query(MaintenanceRequest).join(
        RentalAgreement,
        MaintenanceRequest.agreement_id == RentalAgreement.id
    ).filter(
        RentalAgreement.tenant_id == tenant.id
    ).order_by(
        MaintenanceRequest.created_at.desc(),
        MaintenanceRequest.id.desc()
    ).all()

    return [
        maintenance_response(request, request.agreement)
        for request in requests
    ]


@router.get("/", response_model=list[MaintenanceRequestResponse])
def list_maintenance_requests(
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Owner", "Admin")

    query = db.query(MaintenanceRequest).join(
        RentalAgreement,
        MaintenanceRequest.agreement_id == RentalAgreement.id
    )
    if user.role.role_name == "Owner":
        query = query.join(
            Property,
            RentalAgreement.property_id == Property.id
        ).filter(Property.owner_id == user.id)

    requests = query.order_by(
        MaintenanceRequest.created_at.desc(),
        MaintenanceRequest.id.desc()
    ).all()

    return [
        maintenance_response(request, request.agreement)
        for request in requests
    ]


@router.get("/{request_id}", response_model=MaintenanceRequestResponse)
def get_maintenance_request(
    request_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    request = get_request_or_404(db, request_id)
    check_request_access(db, user, request)

    return maintenance_response(request, request.agreement)


@router.patch(
    "/{request_id}/status",
    response_model=MaintenanceRequestResponse
)
def update_maintenance_request_status(
    request_id: int,
    request_data: MaintenanceRequestStatusUpdate,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Owner")

    request = get_request_or_404(db, request_id)
    check_request_access(db, user, request)

    request.status = request_data.status
    commit_changes(db, "Unable to update maintenance request")
    db.refresh(request)

    return maintenance_response(request, request.agreement)
