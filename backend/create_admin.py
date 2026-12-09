from getpass import getpass

from pydantic import ValidationError

from app.database import SessionLocal
from app.models.roles import Role
from app.models.user import User
from app.schemas.auth import UserRegister
from app.security import hash_password


CONFIRMATION = "CREATE FIRST ADMIN"


def main():
    db = SessionLocal()
    try:
        admin_role = db.query(Role).filter(Role.role_name == "Admin").first()
        if admin_role is None:
            raise SystemExit(
                "The Admin role is missing. Initialize the database roles first; "
                "this command does not create tables or roles."
            )

        existing_admin = (
            db.query(User)
            .filter(User.role_id == admin_role.id)
            .first()
        )
        if existing_admin is not None:
            raise SystemExit(
                "An Admin account already exists. No database changes were made."
            )

        name = input("Admin full name: ").strip()
        email = input("Admin email: ").strip().lower()
        phone = input("Admin phone: ").strip()
        password = getpass("Admin password (minimum 12 characters): ")
        password_confirmation = getpass("Confirm admin password: ")

        try:
            user_data = UserRegister(
                name=name,
                email=email,
                phone=phone,
                password=password,
            )
        except ValidationError:
            raise SystemExit("Please provide a name, valid email, and phone number.")

        if not user_data.name.strip() or not user_data.phone.strip():
            raise SystemExit("Name and phone number cannot be empty.")
        if len(password) < 12:
            raise SystemExit("The admin password must be at least 12 characters.")
        if password != password_confirmation:
            raise SystemExit("The passwords did not match.")

        existing_user = (
            db.query(User)
            .filter(User.email == user_data.email)
            .first()
        )
        if existing_user is not None:
            raise SystemExit(
                "That email is already registered. No database changes were made."
            )

        confirmation = input(
            f"Type {CONFIRMATION!r} to create the first Admin account: "
        )
        if confirmation != CONFIRMATION:
            raise SystemExit("Confirmation did not match. No database changes were made.")

        admin = User(
            name=user_data.name.strip(),
            email=user_data.email,
            phone=user_data.phone.strip(),
            password_hash=hash_password(password),
            role_id=admin_role.id,
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Admin account created for {admin.email}.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
