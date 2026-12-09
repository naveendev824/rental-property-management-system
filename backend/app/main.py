
from fastapi import FastAPI

from app.routes.auth import router as auth_router
from app.routes.property import router as property_router
from app.routes.tenant import router as tenant_router
from app.routes.admin import router as admin_router
from app.routes.rental_agreement import router as agreement_router
from app.routes.payment import router as payment_router
from app.routes.maintenance_request import router as maintenance_router

app = FastAPI()

app.include_router(auth_router)
app.include_router(property_router)
app.include_router(tenant_router)
app.include_router(admin_router)
app.include_router(agreement_router)
app.include_router(payment_router)
app.include_router(maintenance_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to Rental Property Management System"
    }
