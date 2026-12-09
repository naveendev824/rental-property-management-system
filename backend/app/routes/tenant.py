
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.roles import Role
from app.models.tenant import Tenant
from app.schemas.tenant import TenantCreate, TenantResponse, TenantUpdate
from app.security import verify_token

router = APIRouter(prefix="/tenants", tags=["Tenants"])


@router.post("/", response_model=TenantResponse)
def create_tenant(
    tenant_data: TenantCreate,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        owner_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    owner = db.query(User).filter(User.id == owner_id).first()

    if not owner or not owner.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if owner.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can add tenants")

    tenant_user = db.query(User).filter(
        User.id == tenant_data.user_id
    ).first()

    if not tenant_user or not tenant_user.is_active:
        raise HTTPException(status_code=404, detail="Tenant user not found")

    if tenant_user.role.role_name != "Tenant":
        raise HTTPException(status_code=400, detail="Selected user is not a tenant")

    existing_tenant = db.query(Tenant).filter(
        Tenant.user_id == tenant_data.user_id
    ).first()

    if existing_tenant:
        raise HTTPException(status_code=400, detail="Tenant profile already exists")

    new_tenant = Tenant(
    user_id=tenant_data.user_id,
    owner_id=owner.id,
    phone=tenant_data.phone,
    address=tenant_data.address,
    emergency_contact=tenant_data.emergency_contact
)

    db.add(new_tenant)
    db.commit()
    db.refresh(new_tenant)

    return new_tenant



@router.get("/", response_model=list[TenantResponse])
def get_tenants(
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        owner_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    owner = db.query(User).filter(User.id == owner_id).first()

    if not owner or not owner.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if owner.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can view tenants")

    tenants = db.query(Tenant).filter(
        Tenant.owner_id == owner.id
    ).all()

    return tenants



@router.get("/{tenant_id}", response_model=TenantResponse)
def get_tenant(
    tenant_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        owner_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    owner = db.query(User).filter(User.id == owner_id).first()

    if not owner or not owner.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if owner.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can view tenants")

    tenant = db.query(Tenant).filter(
        Tenant.id == tenant_id
    ).first()

    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    if tenant.owner_id != owner.id:
        raise HTTPException(status_code=403, detail="You cannot access this tenant")

    return tenant


@router.patch("/{tenant_id}", response_model=TenantResponse)
def update_tenant(
    tenant_id: int,
    tenant_data: TenantUpdate,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        owner_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    owner = db.query(User).filter(User.id == owner_id).first()

    if not owner or not owner.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if owner.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can update tenants")

    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()

    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    if tenant.owner_id != owner.id:
        raise HTTPException(status_code=403, detail="You cannot update this tenant")

    update_data = tenant_data.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(status_code=400, detail="No tenant changes provided")

    for key, value in update_data.items():
        setattr(tenant, key, value)

    db.commit()
    db.refresh(tenant)

    return tenant



@router.delete("/{tenant_id}")
def delete_tenant(
    tenant_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        owner_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    owner = db.query(User).filter(User.id == owner_id).first()

    if not owner or not owner.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if owner.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can delete tenants")

    tenant = db.query(Tenant).filter(
        Tenant.id == tenant_id
    ).first()

    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    if tenant.owner_id != owner.id:
        raise HTTPException(status_code=403, detail="You cannot delete this tenant")

    db.delete(tenant)
    db.commit()

    return {"message": "Tenant deleted successfully"}
