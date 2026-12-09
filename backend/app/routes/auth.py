
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.models.refresh_token import RefreshToken
from app.database import get_db
from app.models.user import User
from app.models.roles import Role
from app.schemas.auth import UserRegister, UserResponse, UserLogin,RefreshTokenRequest
from app.security import (hash_password,verify_password,create_access_token,create_refresh_token, verify_token)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse)
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):

    # Check whether email already exists
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    # Get Tenant role
    tenant_role = db.query(Role).filter(
        Role.role_name == "Tenant"
    ).first()

    if not tenant_role:
        raise HTTPException(
            status_code=404,
            detail="Tenant role not found"
        )

    # Hash password
    hashed_password = hash_password(user_data.password)

    # Create new user
    new_user = User(
        name=user_data.name,
        email=user_data.email,
        phone=user_data.phone,
        password_hash=hashed_password,
        role_id=tenant_role.id
    )

    # Save user in database
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user

@router.post("/login")
def login_user(user_data: UserLogin, db: Session = Depends(get_db)):

    # Find user by email
    user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    # Check whether user exists
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    # Verify password
    if not verify_password(user_data.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    # Check whether account is active
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    # Generate access token
    access_token = create_access_token({
        "sub": str(user.id),
        "role": user.role.role_name
    })

    # Generate refresh token
    refresh_token = create_refresh_token({
        "sub": str(user.id),
        "role": user.role.role_name
    })
   
     # Get token expiry
    payload = verify_token(refresh_token)
    expires_at = datetime.fromtimestamp(
    payload["exp"],
    tz=timezone.utc
)

        # Hash refresh token
    hashed_refresh_token = hash_password(refresh_token)

        # Save refresh token in database
    db_refresh_token = RefreshToken(
    user_id=user.id,
    token_hash=hashed_refresh_token,
    expires_at=expires_at
)

    db.add(db_refresh_token)
    db.commit()

    return {
        "message": "Login successful",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@router.post("/refresh")
def refresh_access_token(
    token_data: RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    # Verify refresh token
    payload = verify_token(token_data.refresh_token)

    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired refresh token"
        )

    # Get user ID
    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid refresh token"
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

    # Find stored refresh token
    stored_tokens = db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id,
        RefreshToken.is_revoked == False
    ).all()

    valid_token = None

    for stored_token in stored_tokens:
        if verify_password(
            token_data.refresh_token,
            stored_token.token_hash
        ):
            valid_token = stored_token
            break

    if not valid_token:
        raise HTTPException(
            status_code=401,
            detail="Refresh token revoked or not found"
        )

    # Generate new access token
    new_access_token = create_access_token({
        "sub": str(user.id),
        "role": user.role.role_name
    })

    return {
        "access_token": new_access_token,
        "token_type": "bearer"
    }



@router.post("/logout")
def logout_user(
    token_data: RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    # Verify refresh token
    payload = verify_token(token_data.refresh_token)

    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired refresh token"
        )

    # Find stored refresh tokens
    stored_tokens = db.query(RefreshToken).filter(
        RefreshToken.user_id == int(payload["sub"]),
        RefreshToken.is_revoked == False
    ).all()

    for stored_token in stored_tokens:
        if verify_password(
            token_data.refresh_token,
            stored_token.token_hash
        ):
            stored_token.is_revoked = True
            db.commit()

            return {
                "message": "Logout successful"
            }

    raise HTTPException(
        status_code=401,
        detail="Refresh token not found or already revoked"
    )



@router.get("/profile")
def get_profile(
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

    # Find user in database
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="User not found or inactive"
        )

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role.role_name
    }



def check_user_role(user, allowed_roles):

    if user.role.role_name not in allowed_roles:
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to access this resource"
        )

    return True



@router.get("/admin-dashboard")
def admin_dashboard(token: str, db: Session = Depends(get_db)):

    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    check_user_role(user, ["Admin"])

    return {"message": "Welcome to Admin Dashboard"}


@router.get("/owner-dashboard")
def owner_dashboard(token: str, db: Session = Depends(get_db)):

    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    check_user_role(user, ["Owner"])

    return {"message": "Welcome to Owner Dashboard"}


@router.get("/tenant-dashboard")
def tenant_dashboard(token: str, db: Session = Depends(get_db)):

    payload = verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(
        User.id == int(payload["sub"])
    ).first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found")

    check_user_role(user, ["Tenant"])

    return {"message": "Welcome to Tenant Dashboard"}