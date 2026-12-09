
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.security import verify_token

from app.models.user import User
from app.models.property import Property
from app.models.tenant import Tenant
from app.models.rental_agreement import RentalAgreement

from app.schemas.rental_agreement import (
    RentalAgreementCreate,
    RentalAgreementUpdate,
    RentalAgreementResponse
)


router = APIRouter(
    prefix="/agreements",
    tags=["Rental Agreements"]
)


# --------------------------------------------------
# COMMON AUTHENTICATION HELPER
# --------------------------------------------------

def get_logged_in_user(token: str, db: Session):

    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid access token"
        )

    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    return user


def check_owner(user: User):

    if user.role.role_name != "Owner":
        raise HTTPException(
            status_code=403,
            detail="Only Owners can access this resource"
        )


# --------------------------------------------------
# AUTOMATIC AGREEMENT EXPIRY HELPER
# --------------------------------------------------

def update_expired_agreements(
    db: Session,
    property_ids: list[int]
):
    """
    Find expired agreements for the given properties.

    An agreement expires when its end_date is before today.
    After expiry, update the property status depending
    on whether another active agreement covers today.
    """

    if not property_ids:
        return False

    today = date.today()

    expired_agreements = db.query(RentalAgreement).filter(
        RentalAgreement.property_id.in_(property_ids),
        RentalAgreement.status == "Active",
        RentalAgreement.end_date < today
    ).all()

    if not expired_agreements:
        return False

    # Change expired agreement statuses
    affected_property_ids = set()

    for agreement in expired_agreements:
        agreement.status = "Expired"
        affected_property_ids.add(agreement.property_id)

    db.flush()

    # Synchronize property status
    for property_id in affected_property_ids:

        property = db.query(Property).filter(
            Property.id == property_id
        ).first()

        if not property:
            continue

        # Do not overwrite maintenance status
        if property.status == "Under Maintenance":
            continue

        current_active_agreement = db.query(RentalAgreement).filter(
            RentalAgreement.property_id == property_id,
            RentalAgreement.status == "Active",
            RentalAgreement.start_date <= today,
            RentalAgreement.end_date >= today
        ).first()

        if current_active_agreement:
            property.status = "Occupied"
        else:
            property.status = "Available"

    return True


# --------------------------------------------------
# API 1: CREATE RENTAL AGREEMENT
# POST /agreements
# --------------------------------------------------

@router.post(
    "/",
    response_model=RentalAgreementResponse
)
def create_agreement(
    agreement_data: RentalAgreementCreate,
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)
    check_owner(user)

    if agreement_data.end_date <= agreement_data.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date must be after start date"
        )

    property = db.query(Property).filter(
        Property.id == agreement_data.property_id
    ).first()

    if not property:
        raise HTTPException(
            status_code=404,
            detail="Property not found"
        )

    if property.owner_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot use another owner's property"
        )

    if property.status == "Under Maintenance":
        raise HTTPException(
            status_code=400,
            detail="Property is under maintenance"
        )

    # Update expired agreements before checking availability
    update_expired_agreements(db, [property.id])

    tenant = db.query(Tenant).filter(
        Tenant.id == agreement_data.tenant_id
    ).first()

    if not tenant:
        raise HTTPException(
            status_code=404,
            detail="Tenant not found"
        )

    if tenant.owner_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot use another owner's tenant"
        )

    overlapping_agreement = db.query(RentalAgreement).filter(
        RentalAgreement.property_id == property.id,
        RentalAgreement.status == "Active",
        RentalAgreement.start_date <= agreement_data.end_date,
        RentalAgreement.end_date >= agreement_data.start_date
    ).first()

    if overlapping_agreement:
        raise HTTPException(
            status_code=400,
            detail="Property already has an overlapping active agreement"
        )

    new_agreement = RentalAgreement(
        property_id=property.id,
        tenant_id=tenant.id,
        start_date=agreement_data.start_date,
        end_date=agreement_data.end_date,
        monthly_rent=agreement_data.monthly_rent,
        security_deposit=agreement_data.security_deposit,
        rent_due_day=agreement_data.rent_due_day,
        status="Active"
    )

    property.status = "Occupied"

    db.add(new_agreement)
    db.commit()
    db.refresh(new_agreement)

    return new_agreement


# --------------------------------------------------
# API 2: LIST OWNER AGREEMENTS
# GET /agreements
# --------------------------------------------------

@router.get(
    "/",
    response_model=list[RentalAgreementResponse]
)
def get_agreements(
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)
    check_owner(user)

    property_ids = [
        row[0] for row in db.query(Property.id).filter(
            Property.owner_id == user.id
        ).all()
    ]

    updated = update_expired_agreements(db, property_ids)

    if updated:
        db.commit()

    agreements = db.query(RentalAgreement).join(
        Property,
        RentalAgreement.property_id == Property.id
    ).filter(
        Property.owner_id == user.id
    ).order_by(
        RentalAgreement.id.desc()
    ).all()

    return agreements


# --------------------------------------------------
# API 3: TENANT VIEW OWN AGREEMENTS
# GET /agreements/my
# --------------------------------------------------

@router.get(
    "/my",
    response_model=list[RentalAgreementResponse]
)
def get_my_agreements(
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)

    if user.role.role_name != "Tenant":
        raise HTTPException(
            status_code=403,
            detail="Only Tenants can view their own agreements"
        )

    tenant = db.query(Tenant).filter(
        Tenant.user_id == user.id
    ).first()

    if not tenant:
        raise HTTPException(
            status_code=404,
            detail="Tenant profile not found"
        )

    property_ids = [
        row[0] for row in db.query(
            RentalAgreement.property_id
        ).filter(
            RentalAgreement.tenant_id == tenant.id
        ).all()
    ]

    updated = update_expired_agreements(db, property_ids)

    if updated:
        db.commit()

    agreements = db.query(RentalAgreement).filter(
        RentalAgreement.tenant_id == tenant.id
    ).order_by(
        RentalAgreement.id.desc()
    ).all()

    return agreements


# --------------------------------------------------
# API 4: GET SINGLE AGREEMENT
# GET /agreements/{agreement_id}
# --------------------------------------------------

@router.get(
    "/{agreement_id}",
    response_model=RentalAgreementResponse
)
def get_agreement(
    agreement_id: int,
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)

    agreement = db.query(RentalAgreement).filter(
        RentalAgreement.id == agreement_id
    ).first()

    if not agreement:
        raise HTTPException(
            status_code=404,
            detail="Rental agreement not found"
        )

    if user.role.role_name == "Owner":

        property = db.query(Property).filter(
            Property.id == agreement.property_id
        ).first()

        if not property or property.owner_id != user.id:
            raise HTTPException(
                status_code=403,
                detail="You cannot access this agreement"
            )

    elif user.role.role_name == "Tenant":

        tenant = db.query(Tenant).filter(
            Tenant.id == agreement.tenant_id,
            Tenant.user_id == user.id
        ).first()

        if not tenant:
            raise HTTPException(
                status_code=403,
                detail="You cannot access this agreement"
            )

    else:
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to access this agreement"
        )

    updated = update_expired_agreements(
        db,
        [agreement.property_id]
    )

    if updated:
        db.commit()
        db.refresh(agreement)

    return agreement


# --------------------------------------------------
# API 5: UPDATE RENTAL AGREEMENT
# PATCH /agreements/{agreement_id}
# --------------------------------------------------

@router.patch(
    "/{agreement_id}",
    response_model=RentalAgreementResponse
)
def update_agreement(
    agreement_id: int,
    agreement_data: RentalAgreementUpdate,
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)
    check_owner(user)

    agreement = db.query(RentalAgreement).filter(
        RentalAgreement.id == agreement_id
    ).first()

    if not agreement:
        raise HTTPException(
            status_code=404,
            detail="Rental agreement not found"
        )

    property = db.query(Property).filter(
        Property.id == agreement.property_id
    ).first()

    if not property or property.owner_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot update this agreement"
        )

    update_expired_agreements(db, [property.id])

    if agreement.status != "Active":
        raise HTTPException(
            status_code=400,
            detail="Only active agreements can be updated"
        )

    update_data = agreement_data.model_dump(
        exclude_unset=True
    )

    new_start_date = update_data.get(
        "start_date",
        agreement.start_date
    )

    new_end_date = update_data.get(
        "end_date",
        agreement.end_date
    )

    if new_end_date <= new_start_date:
        raise HTTPException(
            status_code=400,
            detail="End date must be after start date"
        )

    overlapping_agreement = db.query(RentalAgreement).filter(
        RentalAgreement.property_id == agreement.property_id,
        RentalAgreement.id != agreement.id,
        RentalAgreement.status == "Active",
        RentalAgreement.start_date <= new_end_date,
        RentalAgreement.end_date >= new_start_date
    ).first()

    if overlapping_agreement:
        raise HTTPException(
            status_code=400,
            detail="Updated dates overlap another active agreement"
        )

    for key, value in update_data.items():
        setattr(agreement, key, value)

    db.commit()
    db.refresh(agreement)

    return agreement


# --------------------------------------------------
# API 6: TERMINATE RENTAL AGREEMENT
# POST /agreements/{agreement_id}/terminate
# --------------------------------------------------

@router.post(
    "/{agreement_id}/terminate"
)
def terminate_agreement(
    agreement_id: int,
    token: str,
    db: Session = Depends(get_db)
):

    user = get_logged_in_user(token, db)
    check_owner(user)

    agreement = db.query(RentalAgreement).filter(
        RentalAgreement.id == agreement_id
    ).first()

    if not agreement:
        raise HTTPException(
            status_code=404,
            detail="Rental agreement not found"
        )

    property = db.query(Property).filter(
        Property.id == agreement.property_id
    ).first()

    if not property or property.owner_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot terminate this agreement"
        )

    update_expired_agreements(db, [property.id])

    if agreement.status != "Active":
        raise HTTPException(
            status_code=400,
            detail="Only active agreements can be terminated"
        )

    agreement.status = "Terminated"

    today = date.today()

    other_active_agreement = db.query(RentalAgreement).filter(
        RentalAgreement.property_id == property.id,
        RentalAgreement.id != agreement.id,
        RentalAgreement.status == "Active",
        RentalAgreement.start_date <= today,
        RentalAgreement.end_date >= today
    ).first()

    if not other_active_agreement:
        property.status = "Available"

    db.commit()

    return {
        "message": "Rental agreement terminated successfully",
        "agreement_id": agreement.id,
        "status": agreement.status,
        "property_status": property.status
    }
