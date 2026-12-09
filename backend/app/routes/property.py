
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.property import Property
from app.schemas.property import PropertyCreate, PropertyResponse, PropertyUpdate
from app.security import verify_token

router = APIRouter(prefix="/properties", tags=["Properties"])


@router.post("/", response_model=PropertyResponse)
def create_property(
    property_data: PropertyCreate,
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

    # Get user ID
    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid access token"
        )

    # Find user
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    # Check Owner role
    if user.role.role_name != "Owner":
        raise HTTPException(
            status_code=403,
            detail="Only property owners can add properties"
        )

    # Create property
    new_property = Property(
        owner_id=user.id,
        property_name=property_data.property_name,
        property_type=property_data.property_type,
        address=property_data.address,
        city=property_data.city,
        state=property_data.state,
        pin_code=property_data.pin_code,
        bedrooms=property_data.bedrooms,
        bathrooms=property_data.bathrooms,
        monthly_rent=property_data.monthly_rent,
        security_deposit=property_data.security_deposit,
        description=property_data.description
    )

    db.add(new_property)
    db.commit()
    db.refresh(new_property)

    return new_property


@router.get("/", response_model=list[PropertyResponse])
def get_properties(
    token: str,
    db: Session = Depends(get_db)
):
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

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    if user.role.role_name == "Admin":
        properties = db.query(Property).all()

    elif user.role.role_name == "Owner":
        properties = db.query(Property).filter(
            Property.owner_id == user.id
        ).all()

    else:
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to view this property list"
        )

    return properties




@router.get("/{property_id}", response_model=PropertyResponse)
def get_property(
    property_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    property = db.query(Property).filter(
        Property.id == property_id
    ).first()

    if not property:
        raise HTTPException(status_code=404, detail="Property not found")

    if user.role.role_name == "Admin":
        return property

    elif user.role.role_name == "Owner":
        if property.owner_id != user.id:
            raise HTTPException(status_code=403, detail="You cannot access this property")
        return property

    else:
        raise HTTPException(status_code=403, detail="You don't have permission")





@router.patch("/{property_id}", response_model=PropertyResponse)
def update_property(
    property_id: int,
    property_data: PropertyUpdate,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if user.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can update properties")

    property = db.query(Property).filter(
        Property.id == property_id
    ).first()

    if not property:
        raise HTTPException(status_code=404, detail="Property not found")

    if property.owner_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot update this property")

    update_data = property_data.model_dump(exclude_unset=True)

    for key, value in update_data.items():
        setattr(property, key, value)

    db.commit()
    db.refresh(property)

    return property




@router.delete("/{property_id}")
def delete_property(
    property_id: int,
    token: str,
    db: Session = Depends(get_db)
):
    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid access token")

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    if user.role.role_name != "Owner":
        raise HTTPException(status_code=403, detail="Only owners can delete properties")

    property = db.query(Property).filter(
        Property.id == property_id
    ).first()

    if not property:
        raise HTTPException(status_code=404, detail="Property not found")

    if property.owner_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot delete this property")

    db.delete(property)
    db.commit()

    return {"message": "Property deleted successfully"}


