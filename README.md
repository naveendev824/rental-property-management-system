# Rental Property Management System

A web-based application designed to simplify rental property management.

## Technology Stack

- **Backend:** Python, FastAPI
- **Frontend:** React, JavaScript
- **Database:** PostgreSQL
- **ORM:** SQLAlchemy
- **Authentication:** JWT
- **Tools:** Git, GitHub, Docker, Postman

## Main Features

- User authentication and authorization
- Role-based access for Admin, Owner, and Tenant
- Property management
- Tenant management
- Rental agreement management
- Rent payment tracking
- Maintenance request management
- Role-based dashboards

## User Roles

- **Admin:** Manages the platform and creates Owner dashboards.
- **Owner:** Manages properties, tenants, and rental agreements.
- **Tenant:** Views rental information and manages maintenance requests.

## Project Status

Full-stack rental property management application.

## Backend environment

Create local environment files from the examples and set private values before
starting the database and backend. For example, in PowerShell from the
repository root:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Set the root `.env` database variables to private values. Set `DATABASE_URL` in
`backend/.env` to use the same database credentials and database name, and use
the generated value for `SECRET_KEY`. The Compose database port is bound to
localhost only. Both `.env` files are ignored by Git.

For an existing PostgreSQL data volume, changing `POSTGRES_PASSWORD` in the
root `.env` does not change the password already stored in PostgreSQL. Rotate
the database role password in PostgreSQL and update both environment files to
match before restarting dependent services.
