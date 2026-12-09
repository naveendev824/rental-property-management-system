
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.property import Property
from app.database import get_db
from app.models.user import User
from app.security import verify_token
from app.routes.auth import check_user_role
from app.schemas.admin import OwnerCreate
from app.security import hash_password
from app.schemas.admin import UserStatusUpdate

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


@router.get("/users")
def get_all_users(
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Get logged-in Admin
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin role using your existing function
    check_user_role(admin, ["Admin"])

    # Retrieve all registered users
    users = db.query(User).order_by(User.id).all()

    return [
        {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "role": user.role.role_name,
            "is_active": user.is_active,
            "created_at": user.created_at
        }
        for user in users
    ]



from app.models.roles import Role


@router.get("/owners")
def get_all_owners(
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Find logged-in user
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin permission
    check_user_role(admin, ["Admin"])

    # Find Owner role
    owner_role = db.query(Role).filter(
        Role.role_name == "Owner"
    ).first()

    if not owner_role:
        raise HTTPException(
            status_code=404,
            detail="Owner role not found"
        )

    # Retrieve all Owners
    owners = db.query(User).filter(
        User.role_id == owner_role.id
    ).order_by(User.id).all()

    return [
        {
            "id": owner.id,
            "name": owner.name,
            "email": owner.email,
            "phone": owner.phone,
            "role": owner.role.role_name,
            "is_active": owner.is_active,
            "created_at": owner.created_at
        }
        for owner in owners
    ]



@router.get("/tenants")
def get_all_tenants(
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Find logged-in user
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin permission
    check_user_role(admin, ["Admin"])

    # Find Tenant role
    tenant_role = db.query(Role).filter(
        Role.role_name == "Tenant"
    ).first()

    if not tenant_role:
        raise HTTPException(
            status_code=404,
            detail="Tenant role not found"
        )

    # Retrieve all Tenants
    tenants = db.query(User).filter(
        User.role_id == tenant_role.id
    ).order_by(User.id).all()

    return [
        {
            "id": tenant.id,
            "name": tenant.name,
            "email": tenant.email,
            "phone": tenant.phone,
            "role": tenant.role.role_name,
            "is_active": tenant.is_active,
            "created_at": tenant.created_at
        }
        for tenant in tenants
    ]



@router.post("/owners")
def create_owner(
    owner_data: OwnerCreate,
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Find logged-in user
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin permission
    check_user_role(admin, ["Admin"])

    # Check whether email already exists
    existing_user = db.query(User).filter(
        User.email == owner_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    # Find Owner role
    owner_role = db.query(Role).filter(
        Role.role_name == "Owner"
    ).first()

    if not owner_role:
        raise HTTPException(
            status_code=404,
            detail="Owner role not found"
        )

    # Hash password
    hashed_password = hash_password(owner_data.password)

    # Create Owner
    new_owner = User(
        name=owner_data.name,
        email=owner_data.email,
        phone=owner_data.phone,
        password_hash=hashed_password,
        role_id=owner_role.id
    )

    db.add(new_owner)
    db.commit()
    db.refresh(new_owner)

    return {
        "message": "Owner account created successfully",
        "id": new_owner.id,
        "name": new_owner.name,
        "email": new_owner.email,
        "phone": new_owner.phone,
        "role": new_owner.role.role_name,
        "is_active": new_owner.is_active
    }



@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    status_data: UserStatusUpdate,
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Find logged-in user
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin permission
    check_user_role(admin, ["Admin"])

    # Find target user
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    # Update account status
    user.is_active = status_data.is_active

    db.commit()
    db.refresh(user)

    return {
        "message": "User account status updated successfully",
        "user_id": user.id,
        "is_active": user.is_active
    }



@router.get("/statistics")
def get_admin_statistics(
    token: str,
    db: Session = Depends(get_db)
):
    # Verify access token
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    # Find logged-in user
    admin = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Admin permission
    check_user_role(admin, ["Admin"])

    # Count total users
    total_users = db.query(func.count(User.id)).scalar()

    # Count Owners
    total_owners = db.query(User).join(
        Role, User.role_id == Role.id
    ).filter(
        Role.role_name == "Owner"
    ).count()

    # Count Tenants
    total_tenants = db.query(User).join(
        Role, User.role_id == Role.id
    ).filter(
        Role.role_name == "Tenant"
    ).count()

    # Count properties
    total_properties = db.query(
        func.count(Property.id)
    ).scalar()

    return {
        "total_users": total_users,
        "total_owners": total_owners,
        "total_tenants": total_tenants,
        "total_properties": total_properties
    }
