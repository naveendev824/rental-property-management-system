
from app.database import Base, engine, SessionLocal

from app.models.user import User
from app.models.roles import Role
from app.models.refresh_token import RefreshToken
from app.models.property import Property
from app.models.tenant import Tenant
from app.models.rental_agreement import RentalAgreement
from app.models.payment import Payment
from app.models.maintenance_request import MaintenanceRequest


# Create database tables
Base.metadata.create_all(bind=engine)


# Create database session
db = SessionLocal()

try:
    default_roles = [
        {
            "role_name": "Admin",
            "description": "Manages the entire application"
        },
        {
            "role_name": "Owner",
            "description": "Manages rental properties"
        },
        {
            "role_name": "Tenant",
            "description": "Views and manages own rental information"
        }
    ]

    for role_data in default_roles:

        existing_role = db.query(Role).filter(
            Role.role_name == role_data["role_name"]
        ).first()

        if not existing_role:
            new_role = Role(**role_data)
            db.add(new_role)

    db.commit()

    print("Database tables created successfully!")
    print("Default roles inserted successfully!")

except Exception:
    db.rollback()
    raise

finally:
    db.close()

