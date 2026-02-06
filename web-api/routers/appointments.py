"""Appointment management routes."""
from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

from database import appointments_store, patients_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


class AppointmentCreate(BaseModel):
    patient_id: str
    doctor_id: str
    date: datetime
    notes: Optional[str] = None


class AppointmentUpdate(BaseModel):
    date: Optional[datetime] = None
    status: Optional[str] = None
    prescription_id: Optional[str] = None
    notes: Optional[str] = None


class AppointmentResponse(BaseModel):
    id: str
    patient_id: str
    doctor_id: str
    date: str
    status: str = "scheduled"
    prescription_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[str] = None


# Routes with prefixes MUST be before /{appointment_id}
@router.get("/doctor/{doctor_id}", response_model=List[AppointmentResponse])
@limiter.limit("30/minute")
async def get_doctor_appointments(request: Request, doctor_id: str, status: Optional[str] = None):
    """Get appointments for a doctor."""
    appointments = appointments_store.get_by_field("doctor_id", doctor_id)
    if status:
        appointments = [a for a in appointments if a.get("status") == status]
    appointments.sort(key=lambda x: x.get("date", ""))
    return [AppointmentResponse(**a) for a in appointments]


@router.get("/patient/{patient_id}", response_model=List[AppointmentResponse])
@limiter.limit("30/minute")
async def get_patient_appointments(request: Request, patient_id: str):
    """Get appointments for a patient."""
    appointments = appointments_store.get_by_field("patient_id", patient_id)
    appointments.sort(key=lambda x: x.get("date", ""), reverse=True)
    return [AppointmentResponse(**a) for a in appointments]


@router.post("", response_model=AppointmentResponse)
@limiter.limit("20/minute")
async def create_appointment(request: Request, data: AppointmentCreate):
    """Create appointment."""
    patient = patients_store.get_by_id(data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    appointment = {
        "id": str(uuid.uuid4()),
        "patient_id": data.patient_id,
        "doctor_id": data.doctor_id,
        "date": data.date.isoformat(),
        "status": "scheduled",
        "prescription_id": None,
        "notes": data.notes,
    }

    created = appointments_store.create(appointment)
    return AppointmentResponse(**created)


@router.get("", response_model=List[AppointmentResponse])
@limiter.limit("30/minute")
async def list_appointments(
    request: Request,
    doctor_id: Optional[str] = None,
    patient_id: Optional[str] = None,
    status: Optional[str] = None
):
    """List appointments."""
    appointments = appointments_store.get_all()
    if doctor_id:
        appointments = [a for a in appointments if a.get("doctor_id") == doctor_id]
    if patient_id:
        appointments = [a for a in appointments if a.get("patient_id") == patient_id]
    if status:
        appointments = [a for a in appointments if a.get("status") == status]
    appointments.sort(key=lambda x: x.get("date", ""), reverse=True)
    return [AppointmentResponse(**a) for a in appointments]


@router.get("/{appointment_id}", response_model=AppointmentResponse)
@limiter.limit("60/minute")
async def get_appointment(request: Request, appointment_id: str):
    """Get appointment by ID."""
    appointment = appointments_store.get_by_id(appointment_id)
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return AppointmentResponse(**appointment)


@router.put("/{appointment_id}", response_model=AppointmentResponse)
@limiter.limit("20/minute")
async def update_appointment(request: Request, appointment_id: str, data: AppointmentUpdate):
    """Update appointment."""
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    if "date" in updates and isinstance(updates["date"], datetime):
        updates["date"] = updates["date"].isoformat()

    updated = appointments_store.update(appointment_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return AppointmentResponse(**updated)


@router.delete("/{appointment_id}")
@limiter.limit("10/minute")
async def delete_appointment(request: Request, appointment_id: str):
    """Delete appointment."""
    if not appointments_store.delete(appointment_id):
        raise HTTPException(status_code=404, detail="Appointment not found")
    return {"message": "Appointment deleted"}
