"""User management routes."""
from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List
from enum import Enum
import uuid

from database import users_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


class UserRole(str, Enum):
    DOCTOR = "doctor"
    PATIENT = "patient"
    CHEMIST = "chemist"
    PARAMEDIC = "paramedic"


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


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    registration_number: Optional[str] = None
    hospital: Optional[str] = None
    specialization: Optional[str] = None
    pharmacy_name: Optional[str] = None
    license_number: Optional[str] = None


@router.get("", response_model=List[UserResponse])
@limiter.limit("30/minute")
async def list_users(request: Request, role: Optional[UserRole] = None):
    """List all users, optionally filtered by role."""
    if role:
        users = users_store.get_by_field("role", role.value)
    else:
        users = users_store.get_all()
    return [UserResponse(**{k: v for k, v in u.items() if k != "password_hash"}) for u in users]


@router.get("/{user_id}", response_model=UserResponse)
@limiter.limit("60/minute")
async def get_user(request: Request, user_id: str):
    """Get user by ID."""
    user = users_store.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})


@router.put("/{user_id}", response_model=UserResponse)
@limiter.limit("20/minute")
async def update_user(request: Request, user_id: str, data: UserUpdate):
    """Update user."""
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No updates provided")

    updated = users_store.update(user_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return UserResponse(**{k: v for k, v in updated.items() if k != "password_hash"})


@router.delete("/{user_id}")
@limiter.limit("10/minute")
async def delete_user(request: Request, user_id: str):
    """Delete user."""
    if not users_store.delete(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}
