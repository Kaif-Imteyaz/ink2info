#Handles auth, CRUD, and QR operations.

import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

from routers import auth, users, patients, prescriptions, appointments, qr, external

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# Rate limiter
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    logger.info("Starting Ink2Info Web API...")
    yield
    logger.info("Shutting down Ink2Info Web API...")


# Create FastAPI app
app = FastAPI(
    title="Ink2Info Web API",
    description="Authentication, CRUD, and QR code management for Ink2Info",
    version="1.0.0",
    lifespan=lifespan,
)

# Add rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(patients.router, prefix="/api/patients", tags=["patients"])
app.include_router(prescriptions.router, prefix="/api/prescriptions", tags=["prescriptions"])
app.include_router(appointments.router, prefix="/api/appointments", tags=["appointments"])
app.include_router(qr.router, prefix="/api/qr", tags=["qr"])
app.include_router(external.router, prefix="/api/external", tags=["external"])


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "name": "Ink2Info Web API",
        "version": "1.0.0",
        "description": "Authentication, CRUD, and QR management",
        "endpoints": {
            "auth": "/api/auth",
            "users": "/api/users",
            "patients": "/api/patients",
            "prescriptions": "/api/prescriptions",
            "appointments": "/api/appointments",
            "qr": "/api/qr",
            "external": "/api/external"
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    from database import get_storage_mode
    return {
        "status": "ok",
        "storage_mode": get_storage_mode()
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("WEB_API_PORT", "8001"))
    uvicorn.run(app, host="0.0.0.0", port=port)
