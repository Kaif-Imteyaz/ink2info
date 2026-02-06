"""authentication routes."""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
from enum import Enum
import hashlib
import uuid

from database import users_store

router = APIRouter()


class UserRole(str, Enum):
    DOCTOR = "doctor"
    PATIENT = "patient"
    CHEMIST = "chemist"
    PARAMEDIC = "paramedic"


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    phone: str
    role: UserRole
    # Optional role-specific fields
    registration_number: Optional[str] = None
    hospital: Optional[str] = None
    specialization: Optional[str] = None
    pharmacy_name: Optional[str] = None
    license_number: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: Optional[str]
    phone: str
    role: str
    registration_number: Optional[str] = None
    hospital: Optional[str] = None
    specialization: Optional[str] = None
    pharmacy_name: Optional[str] = None
    license_number: Optional[str] = None


def hash_password(password: str) -> str:
    """Simple SHA-256 password hashing."""
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(password: str, hashed: str) -> bool:
    """Verify password against hash."""
    return hash_password(password) == hashed


@router.post("/register", response_model=UserResponse)
async def register(request: RegisterRequest):
    """Register a new user."""
    # Check if email exists
    existing = users_store.get_by_field("email", request.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create user with UUID
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "name": request.name,
        "email": request.email,
        "password_hash": hash_password(request.password),
        "phone": request.phone,
        "role": request.role.value,
        "registration_number": request.registration_number,
        "hospital": request.hospital,
        "specialization": request.specialization,
        "pharmacy_name": request.pharmacy_name,
        "license_number": request.license_number,
    }

    created = users_store.create(user)
    return UserResponse(**{k: v for k, v in created.items() if k != "password_hash"})


@router.post("/login", response_model=UserResponse)
async def login(request: LoginRequest):
    """Login with email and password."""
    users = users_store.get_by_field("email", request.email)
    if not users:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user = users[0]
    password_hash = user.get("password_hash", "")

    # Allow login without password for demo users (backwards compatibility)
    if password_hash and not verify_password(request.password, password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})


@router.get("/user/{user_id}", response_model=UserResponse)
async def get_user(user_id: str):
    """Get user by ID."""
    user = users_store.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})
