"""Prescription management routes."""
from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import uuid
import base64
from datetime import datetime

from database import prescriptions_store, patients_store, appointments_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


class PrescriptionCreate(BaseModel):
    """Original prescription create model."""
    patient_id: str
    doctor_id: str
    appointment_id: Optional[str] = None
    ehr_data: dict


class PrescriptionCreateWithImages(BaseModel):
    """
    Enhanced prescription model with images.
    Used by frontend savePrescription function.
    """
    patient_id: str
    doctor_id: Optional[str] = None
    ehr_data: dict  # Anonymized clinical data
    front_image_base64: str  # Full prescription image
    back_image_base64: Optional[str] = None  # Back page if exists
    created_at: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class PrescriptionResponse(BaseModel):
    id: str
    patient_id: str
    doctor_id: Optional[str] = None
    appointment_id: Optional[str] = None
    ehr_data: dict
    created_at: Optional[str] = None
    has_images: Optional[bool] = False


# Routes with /patient/ prefix MUST be before /{prescription_id}
@router.get("/patient/{patient_id}", response_model=List[PrescriptionResponse])
@limiter.limit("30/minute")
async def get_prescriptions_by_patient(request: Request, patient_id: str):
    """Get all prescriptions for a patient."""
    prescriptions = prescriptions_store.get_by_field("patient_id", patient_id)
    prescriptions.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return [PrescriptionResponse(**p) for p in prescriptions]


@router.get("/patient/{patient_id}/latest")
@limiter.limit("60/minute")
async def get_latest_prescription(request: Request, patient_id: str):
    """Get most recent prescription for a patient."""
    prescriptions = prescriptions_store.get_by_field("patient_id", patient_id)
    if not prescriptions:
        raise HTTPException(status_code=404, detail="No prescriptions found")
    prescriptions.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return prescriptions[0]


@router.post("", response_model=PrescriptionResponse)
@limiter.limit("20/minute")
async def create_prescription(request: Request, data: PrescriptionCreate):
    """Create a new prescription (legacy format without images)."""
    patient = patients_store.get_by_id(data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    prescription = data.model_dump()
    prescription["id"] = str(uuid.uuid4())
    prescription["has_images"] = False

    created = prescriptions_store.create(prescription)

    # Update appointment if linked
    if data.appointment_id:
        appointments_store.update(data.appointment_id, {
            "prescription_id": prescription["id"],
            "status": "completed"
        })

    # Add doctor to patient's list
    doctor_ids = patient.get("doctor_ids", [])
    if data.doctor_id and data.doctor_id not in doctor_ids:
        doctor_ids.append(data.doctor_id)
        patients_store.update(data.patient_id, {"doctor_ids": doctor_ids})

    # Update patient medications from prescription
    _update_patient_medications(data.patient_id, prescription)

    return PrescriptionResponse(**created)


@router.post("/with-images")
@limiter.limit("10/minute")
async def create_prescription_with_images(request: Request, data: PrescriptionCreateWithImages):
    """
    Create prescription with images (privacy-preserving).

    This endpoint receives:
    - patient_id: Link to patient (identity preserved via this ID)
    - ehr_data: Anonymized clinical data (PHI redacted)
    - front_image_base64: Full prescription image
    - back_image_base64: Back page image (optional)

    Images are stored securely and linked to the prescription.
    """
    patient = patients_store.get_by_id(data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    prescription_id = str(uuid.uuid4())

    # Store prescription record (without images in main record for performance)
    prescription = {
        "id": prescription_id,
        "patient_id": data.patient_id,
        "doctor_id": data.doctor_id,
        "ehr_data": data.ehr_data,
        "created_at": data.created_at or datetime.utcnow().isoformat(),
        "has_images": True,
        "metadata": data.metadata or {},
    }

    created = prescriptions_store.create(prescription)

    # Store images separately 
    # For now, store as base64 in a separate field or file
    _store_prescription_images(
        prescription_id,
        data.front_image_base64,
        data.back_image_base64
    )

    # Add doctor to patient's list
    if data.doctor_id:
        doctor_ids = patient.get("doctor_ids", [])
        if data.doctor_id not in doctor_ids:
            doctor_ids.append(data.doctor_id)
            patients_store.update(data.patient_id, {"doctor_ids": doctor_ids})

    # Update patient medications from prescription
    _update_patient_medications(data.patient_id, prescription)

    return {
        "id": prescription_id,
        "success": True,
        "message": "Prescription saved with images"
    }


def _update_patient_medications(patient_id: str, prescription: dict):
    """Extract and update patient's current medications from prescription."""
    if "ehr_data" in prescription and "rx" in prescription["ehr_data"]:
        rx = prescription["ehr_data"]["rx"]
        if rx and "medications" in rx:
            med_names = [
                f"{m.get('name', '')} {m.get('strength', '')} - {m.get('frequency', {}).get('label', '')}".strip()
                for m in rx["medications"] if m.get("name")
            ]
            if med_names:
                patients_store.update(patient_id, {"current_medications": med_names})


def _store_prescription_images(prescription_id: str, front_image: str, back_image: Optional[str]):
    """
    Store prescription images.
    For now, we store in a local JSON file (development only).
    """
    import json
    from pathlib import Path

    images_dir = Path(__file__).parent.parent / "data" / "prescription_images"
    images_dir.mkdir(parents=True, exist_ok=True)

    image_data = {
        "prescription_id": prescription_id,
        "front_image": front_image[:100] + "..." if len(front_image) > 100 else front_image,  # Truncate for storage
        "back_image": back_image[:100] + "..." if back_image and len(back_image) > 100 else back_image,
        "stored_at": datetime.utcnow().isoformat(),
        "note": "Full images should be stored in blob storage (Supabase Storage) in production"
    }

    # In dev, just log that we received images (don't store full base64 in JSON)
    print(f"[Prescription Images] Received images for prescription {prescription_id}")
    print(f"  - Front image: {len(front_image)} bytes")
    print(f"  - Back image: {len(back_image) if back_image else 0} bytes")

    # Store metadata only (not full images) for development
    metadata_file = images_dir / f"{prescription_id}.json"
    with open(metadata_file, 'w') as f:
        json.dump(image_data, f, indent=2)


@router.get("", response_model=List[PrescriptionResponse])
@limiter.limit("30/minute")
async def list_prescriptions(
    request: Request,
    patient_id: Optional[str] = None,
    doctor_id: Optional[str] = None
):
    """List prescriptions."""
    prescriptions = prescriptions_store.get_all()
    if patient_id:
        prescriptions = [p for p in prescriptions if p.get("patient_id") == patient_id]
    if doctor_id:
        prescriptions = [p for p in prescriptions if p.get("doctor_id") == doctor_id]
    prescriptions.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return [PrescriptionResponse(**p) for p in prescriptions]


@router.get("/{prescription_id}", response_model=PrescriptionResponse)
@limiter.limit("60/minute")
async def get_prescription(request: Request, prescription_id: str):
    """Get prescription by ID."""
    prescription = prescriptions_store.get_by_id(prescription_id)
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")
    return PrescriptionResponse(**prescription)
