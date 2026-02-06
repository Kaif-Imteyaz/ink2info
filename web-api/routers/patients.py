"""Patient management routes."""
from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List
import uuid

from database import patients_store, prescriptions_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


class EmergencyContact(BaseModel):
    name: str
    relationship: str
    phone: str


class Allergen(BaseModel):
    substance: str
    reaction: str
    severity: str


class PatientCreate(BaseModel):
    name: str
    age: str
    sex: str
    phone: str
    user_id: Optional[str] = None
    dob: Optional[str] = None
    blood_type: Optional[str] = None
    address: Optional[str] = None
    uhid: Optional[str] = None
    emergency_contacts: List[EmergencyContact] = []
    allergens: List[Allergen] = []
    current_medications: List[str] = []
    chronic_conditions: List[str] = []
    past_surgeries: List[str] = []


class PatientUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[str] = None
    sex: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None
    blood_type: Optional[str] = None
    address: Optional[str] = None
    uhid: Optional[str] = None
    emergency_contacts: Optional[List[EmergencyContact]] = None
    allergens: Optional[List[Allergen]] = None
    current_medications: Optional[List[str]] = None
    chronic_conditions: Optional[List[str]] = None
    past_surgeries: Optional[List[str]] = None


class PatientResponse(BaseModel):
    id: str
    name: str
    age: str
    sex: str
    phone: str
    user_id: Optional[str] = None
    dob: Optional[str] = None
    blood_type: Optional[str] = None
    address: Optional[str] = None
    uhid: Optional[str] = None
    qr_token: Optional[str] = None
    emergency_contacts: List[dict] = []
    allergens: List[dict] = []
    current_medications: List[str] = []
    chronic_conditions: List[str] = []
    past_surgeries: List[str] = []
    doctor_ids: List[str] = []


# Route: /user/{user_id} MUST be before /{patient_id}
@router.get("/user/{user_id}", response_model=PatientResponse)
@limiter.limit("60/minute")
async def get_patient_by_user(request: Request, user_id: str):
    """Get patient by user ID."""
    patients = patients_store.get_by_field("user_id", user_id)
    if not patients:
        raise HTTPException(status_code=404, detail="Patient not found for this user")
    return PatientResponse(**patients[0])


@router.post("", response_model=PatientResponse)
@limiter.limit("20/minute")
async def create_patient(request: Request, data: PatientCreate):
    """Create a new patient."""
    patient = data.model_dump()
    patient["id"] = str(uuid.uuid4())
    patient["doctor_ids"] = []
    patient["qr_token"] = None

    # Convert nested models to dicts
    patient["emergency_contacts"] = [c.model_dump() if hasattr(c, 'model_dump') else c for c in patient.get("emergency_contacts", [])]
    patient["allergens"] = [a.model_dump() if hasattr(a, 'model_dump') else a for a in patient.get("allergens", [])]

    created = patients_store.create(patient)
    return PatientResponse(**created)


@router.get("", response_model=List[PatientResponse])
@limiter.limit("30/minute")
async def list_patients(request: Request, doctor_id: Optional[str] = None):
    """List all patients."""
    patients = patients_store.get_all()
    if doctor_id:
        patients = [p for p in patients if doctor_id in p.get("doctor_ids", [])]
    return [PatientResponse(**p) for p in patients]


@router.get("/{patient_id}", response_model=PatientResponse)
@limiter.limit("60/minute")
async def get_patient(request: Request, patient_id: str):
    """Get patient by ID."""
    patient = patients_store.get_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return PatientResponse(**patient)


@router.put("/{patient_id}", response_model=PatientResponse)
@limiter.limit("20/minute")
async def update_patient(request: Request, patient_id: str, data: PatientUpdate):
    """Update patient."""
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No updates provided")

    # Convert nested models
    if "emergency_contacts" in updates:
        updates["emergency_contacts"] = [c.model_dump() if hasattr(c, 'model_dump') else c for c in updates["emergency_contacts"]]
    if "allergens" in updates:
        updates["allergens"] = [a.model_dump() if hasattr(a, 'model_dump') else a for a in updates["allergens"]]

    updated = patients_store.update(patient_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Patient not found")
    return PatientResponse(**updated)


@router.delete("/{patient_id}")
@limiter.limit("10/minute")
async def delete_patient(request: Request, patient_id: str):
    """Delete patient."""
    if not patients_store.delete(patient_id):
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"message": "Patient deleted"}


@router.get("/{patient_id}/prescriptions")
@limiter.limit("30/minute")
async def get_patient_prescriptions(request: Request, patient_id: str):
    """Get all prescriptions for a patient."""
    patient = patients_store.get_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return prescriptions_store.get_by_field("patient_id", patient_id)


@router.post("/{patient_id}/doctors/{doctor_id}")
@limiter.limit("20/minute")
async def add_doctor_to_patient(request: Request, patient_id: str, doctor_id: str):
    """Add doctor to patient's doctor list."""
    patient = patients_store.get_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    doctor_ids = patient.get("doctor_ids", [])
    if doctor_id not in doctor_ids:
        doctor_ids.append(doctor_id)
        patients_store.update(patient_id, {"doctor_ids": doctor_ids})

    return {"message": "Doctor added to patient"}
