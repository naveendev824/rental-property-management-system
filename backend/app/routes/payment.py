import calendar
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.payment import Payment
from app.models.property import Property
from app.models.rental_agreement import RentalAgreement
from app.models.tenant import Tenant
from app.models.user import User
from app.routes.common import commit_changes, get_logged_in_user, require_role
from app.schemas.payment import (
    PaymentCreate,
    PaymentResponse,
    PaymentStatus,
    PaymentUpdate
)


router = APIRouter(prefix="/payments", tags=["Payments"])


def payment_response(payment: Payment, agreement: RentalAgreement) -> dict:
    status = payment.status

    if status != "Paid":
        last_day = calendar.monthrange(
            payment.payment_month.year,
            payment.payment_month.month
        )[1]
        due_date = date(
            payment.payment_month.year,
            payment.payment_month.month,
            min(agreement.rent_due_day, last_day)
        )
        if due_date < date.today():
            status = "Overdue"

    return {
        "id": payment.id,
        "agreement_id": payment.agreement_id,
        "payment_month": payment.payment_month,
        "amount": payment.amount,
        "status": status,
        "payment_method": payment.payment_method,
        "payment_date": payment.payment_date,
        "created_at": payment.created_at
    }


def get_payment_or_404(db: Session, payment_id: int) -> Payment:
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return payment


def check_payment_access(db: Session, user: User, payment: Payment) -> None:
    agreement = payment.agreement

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
        detail="You cannot access this payment"
    )


@router.post("/", response_model=PaymentResponse, status_code=201)
def create_payment(
    payment_data: PaymentCreate,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Owner")

    agreement = db.query(RentalAgreement).join(
        Property,
        RentalAgreement.property_id == Property.id
    ).filter(
        RentalAgreement.id == payment_data.agreement_id,
        Property.owner_id == user.id
    ).first()

    if not agreement:
        raise HTTPException(
            status_code=404,
            detail="Rental agreement not found for this owner"
        )

    month_start = payment_data.payment_month
    month_end = date(
        month_start.year,
        month_start.month,
        calendar.monthrange(month_start.year, month_start.month)[1]
    )
    if month_end < agreement.start_date or month_start > agreement.end_date:
        raise HTTPException(
            status_code=400,
            detail="Payment month is outside the rental agreement period"
        )

    duplicate = db.query(Payment).filter(
        Payment.agreement_id == agreement.id,
        Payment.payment_month == month_start
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="A payment record already exists for this agreement and month"
        )

    payment = Payment(
        agreement_id=agreement.id,
        payment_month=month_start,
        amount=payment_data.amount or agreement.monthly_rent,
        status=payment_data.status,
        payment_method=payment_data.payment_method,
        payment_date=payment_data.payment_date
    )
    db.add(payment)
    commit_changes(
        db,
        "A payment record already exists for this agreement and month"
    )
    db.refresh(payment)

    return payment_response(payment, agreement)


@router.get("/", response_model=list[PaymentResponse])
def list_payments(
    token: str,
    agreement_id: Optional[int] = None,
    status: Optional[PaymentStatus] = None,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Owner", "Admin")

    query = db.query(Payment).join(
        RentalAgreement,
        Payment.agreement_id == RentalAgreement.id
    )
    if user.role.role_name == "Owner":
        query = query.join(
            Property,
            RentalAgreement.property_id == Property.id
        ).filter(Property.owner_id == user.id)
    if agreement_id is not None:
        query = query.filter(Payment.agreement_id == agreement_id)

    payments = query.order_by(
        Payment.payment_month.desc(),
        Payment.id.desc()
    ).all()
    results = [
        payment_response(payment, payment.agreement)
        for payment in payments
    ]

    if status is not None:
        results = [record for record in results if record["status"] == status]

    return results


@router.get("/my", response_model=list[PaymentResponse])
def list_my_payments(
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Tenant")

    tenant = db.query(Tenant).filter(Tenant.user_id == user.id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant profile not found")

    payments = db.query(Payment).join(
        RentalAgreement,
        Payment.agreement_id == RentalAgreement.id
    ).filter(
        RentalAgreement.tenant_id == tenant.id
    ).order_by(
        Payment.payment_month.desc(),
        Payment.id.desc()
    ).all()

    return [
        payment_response(payment, payment.agreement)
        for payment in payments
    ]


@router.get("/{payment_id}", response_model=PaymentResponse)
def get_payment(
    payment_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    payment = get_payment_or_404(db, payment_id)
    check_payment_access(db, user, payment)

    return payment_response(payment, payment.agreement)


@router.patch("/{payment_id}", response_model=PaymentResponse)
def update_payment(
    payment_id: int,
    payment_data: PaymentUpdate,
    token: str,
    db: Session = Depends(get_db)
):
    user = get_logged_in_user(token, db)
    require_role(user, "Owner")

    payment = get_payment_or_404(db, payment_id)
    check_payment_access(db, user, payment)
    update_data = payment_data.model_dump(
        exclude_unset=True,
        exclude_none=True
    )

    if not update_data:
        raise HTTPException(status_code=400, detail="No payment changes provided")

    new_status = update_data.get("status", payment.status)
    if payment.status == "Paid" and new_status == "Pending":
        raise HTTPException(
            status_code=400,
            detail="A paid payment cannot be changed back to pending"
        )

    if new_status == "Paid":
        payment_method = update_data.get(
            "payment_method",
            payment.payment_method
        )
        payment_date = update_data.get("payment_date", payment.payment_date)
        if payment_method is None or payment_date is None:
            raise HTTPException(
                status_code=400,
                detail="Paid payments require a method and payment date"
            )
        payment.payment_method = payment_method
        payment.payment_date = payment_date
    else:
        if "payment_method" in update_data or "payment_date" in update_data:
            raise HTTPException(
                status_code=400,
                detail="Payment details can only be set for a paid payment"
            )
        payment.payment_method = None
        payment.payment_date = None

    payment.status = new_status
    commit_changes(db, "Unable to update payment")
    db.refresh(payment)

    return payment_response(payment, payment.agreement)
