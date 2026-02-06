"""QR code generation and validation routes."""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List, Any
from enum import Enum
from datetime import datetime, timedelta
import hashlib
import hmac
import base64
import json
import os
import uuid
import io

# QR code generation
import qrcode
from qrcode.constants import ERROR_CORRECT_M

from database import patients_store, prescriptions_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)

QR_SECRET_KEY = os.getenv("QR_SECRET_KEY", "ink2info-qr-secret-key-2024")


class AccessLevel(str, Enum):
    DOCTOR = "doctor"
    CHEMIST = "chemist"
    PARAMEDIC = "paramedic"


ACCESS_LEVEL_INFO = {
    AccessLevel.DOCTOR: {
        "name": "Doctor Access",
        "description": "Full access to all medical records",
        "fields": ["all"]
    },
    AccessLevel.CHEMIST: {
        "name": "Pharmacy Access",
        "description": "Prescription and vitals only",
        "fields": ["name", "gender", "prescription", "vitals", "doctor_name"]
    },
    AccessLevel.PARAMEDIC: {
        "name": "Emergency Access",
        "description": "Emergency medical information",
        "fields": ["name", "age", "blood_type", "allergies", "medications", "emergency_contacts"]
    }
}


class QRGenerateRequest(BaseModel):
    patient_id: str
    access_level: AccessLevel
    expires_in_hours: int = 24


class QRValidateRequest(BaseModel):
    qr_data: str
    access_level: Optional[str] = None  # For universal QR codes


class QRAccessResponse(BaseModel):
    success: bool
    access_level: AccessLevel
    patient_name: str
    gender: Optional[str] = None
    age: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    blood_type: Optional[str] = None
    emergency_contacts: Optional[List[dict]] = None
    current_medications: Optional[List[str]] = None
    allergens: Optional[List[dict]] = None
    prescription: Optional[dict] = None
    doctor_name: Optional[str] = None
    last_vitals: Optional[dict] = None
    full_ehr: Optional[dict] = None
    medical_history: Optional[List[dict]] = None


def generate_signature(data: dict) -> str:
    """Generate HMAC signature."""
    message = json.dumps(data, sort_keys=True).encode()
    return hmac.new(QR_SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()[:16]


def verify_signature(data: dict, signature: str) -> bool:
    """Verify HMAC signature."""
    return hmac.compare_digest(generate_signature(data), signature)


def get_or_create_qr_token(patient_id: str) -> str:
    """Get or create lifetime QR token for patient."""
    patient = patients_store.get_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    qr_token = patient.get("qr_token")
    if qr_token:
        return qr_token

    # Generate unique token
    qr_token = f"INK2-{uuid.uuid4().hex[:12].upper()}"
    patients_store.update(patient_id, {"qr_token": qr_token})
    return qr_token


def build_response(patient: dict, access_level: AccessLevel, prescriptions: list) -> QRAccessResponse:
    """Build filtered response based on access level."""
    latest_rx = prescriptions[0] if prescriptions else None

    response = QRAccessResponse(
        success=True,
        access_level=access_level,
        patient_name=patient.get("name", ""),
        gender=patient.get("sex")
    )

    if access_level == AccessLevel.DOCTOR:
        response.full_ehr = latest_rx.get("ehr_data") if latest_rx else None
        response.medical_history = prescriptions
        response.age = patient.get("age")
        response.phone = patient.get("phone")
        response.address = patient.get("address")
        response.blood_type = patient.get("blood_type")
        response.emergency_contacts = patient.get("emergency_contacts", [])
        response.current_medications = patient.get("current_medications", [])
        response.allergens = patient.get("allergens", [])

    elif access_level == AccessLevel.CHEMIST:
        if latest_rx:
            ehr = latest_rx.get("ehr_data", {})
            response.prescription = ehr.get("rx")
            response.doctor_name = ehr.get("signature", {}).get("doctor_name")
            response.last_vitals = ehr.get("vitals")

    elif access_level == AccessLevel.PARAMEDIC:
        response.age = patient.get("age")
        response.phone = patient.get("phone")
        response.address = patient.get("address")
        response.blood_type = patient.get("blood_type")
        response.emergency_contacts = patient.get("emergency_contacts", [])
        response.current_medications = patient.get("current_medications", [])
        response.allergens = patient.get("allergens", [])

    return response


#  LEGACY QR (expiring) 

@router.post("/generate")
@limiter.limit("30/minute")
async def generate_qr(request: Request, data: QRGenerateRequest):
    """Generate expiring QR code."""
    patient = patients_store.get_by_id(data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    expires_at = datetime.utcnow() + timedelta(hours=data.expires_in_hours)
    payload = {
        "pid": data.patient_id,
        "al": data.access_level.value,
        "exp": expires_at.isoformat()
    }
    payload["sig"] = generate_signature(payload)

    qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()

    return {
        "qr_data": f"ink2info://qr/{qr_string}",
        "qr_string": qr_string,
        "access_level": data.access_level.value,
        "access_info": ACCESS_LEVEL_INFO[data.access_level],
        "expires_at": expires_at.isoformat(),
        "patient_name": patient.get("name")
    }


#  LIFETIME QR 

@router.post("/lifetime/generate")
@limiter.limit("30/minute")
async def generate_lifetime_qr(request: Request, patient_id: str, access_level: AccessLevel):
    """Generate lifetime QR code (never expires)."""
    qr_token = get_or_create_qr_token(patient_id)
    patient = patients_store.get_by_id(patient_id)

    payload = {
        "t": qr_token,
        "al": access_level.value,
        "v": "2"
    }
    payload["sig"] = generate_signature(payload)

    qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()

    return {
        "qr_data": f"ink2info://qr/{qr_string}",
        "qr_string": qr_string,
        "qr_token": qr_token,
        "access_level": access_level.value,
        "access_info": ACCESS_LEVEL_INFO[access_level],
        "expires_at": None,
        "patient_name": patient.get("name"),
        "is_lifetime": True
    }


@router.get("/lifetime/{patient_id}")
@limiter.limit("30/minute")
async def get_lifetime_qr_codes(request: Request, patient_id: str):
    """Get all lifetime QR codes for patient."""
    qr_token = get_or_create_qr_token(patient_id)
    patient = patients_store.get_by_id(patient_id)

    qr_codes = {}
    colors = {"doctor": "#22c55e", "chemist": "#3b82f6", "paramedic": "#ef4444"}

    for level in [AccessLevel.DOCTOR, AccessLevel.CHEMIST, AccessLevel.PARAMEDIC]:
        payload = {"t": qr_token, "al": level.value, "v": "2"}
        payload["sig"] = generate_signature(payload)
        qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()

        qr_codes[level.value] = {
            "qr_data": f"ink2info://qr/{qr_string}",
            "qr_string": qr_string,
            "access_level": level.value,
            "access_info": ACCESS_LEVEL_INFO[level],
            "color": colors.get(level.value, "#000000")
        }

    return {
        "patient_id": patient_id,
        "patient_name": patient.get("name"),
        "qr_token": qr_token,
        "is_lifetime": True,
        "qr_codes": qr_codes
    }


#  VALIDATION 

@router.post("/validate", response_model=QRAccessResponse)
@limiter.limit("60/minute")
async def validate_qr(request: Request, data: QRValidateRequest):
    """Validate QR code (handles v1 expiring, v2 lifetime, and universal)."""
    try:
        qr_string = data.qr_data
        if qr_string.startswith("ink2info://qr/"):
            qr_string = qr_string[14:]

        payload = json.loads(base64.urlsafe_b64decode(qr_string.encode()))

        # V2 lifetime QR (including universal)
        if payload.get("v") == "2":
            signature = payload.pop("sig", None)
            if not signature or not verify_signature(payload, signature):
                raise HTTPException(status_code=401, detail="Invalid QR signature")

            patients = patients_store.get_by_field("qr_token", payload["t"])
            if not patients:
                raise HTTPException(status_code=404, detail="Patient not found")

            patient = patients[0]

            # Universal QR - access level provided in request
            if payload.get("u") == "1":
                if not data.access_level:
                    raise HTTPException(status_code=400, detail="Access level required for universal QR")
                try:
                    access_level = AccessLevel(data.access_level)
                except ValueError:
                    raise HTTPException(status_code=400, detail="Invalid access level")
            else:
                # Standard lifetime QR - access level in payload
                access_level = AccessLevel(payload["al"])

            prescriptions = prescriptions_store.get_by_field("patient_id", patient["id"])
            prescriptions.sort(key=lambda x: x.get("created_at", ""), reverse=True)

            return build_response(patient, access_level, prescriptions)

        # V1 expiring QR
        signature = payload.pop("sig", None)
        if not signature or not verify_signature(payload, signature):
            raise HTTPException(status_code=401, detail="Invalid QR signature")

        if datetime.utcnow() > datetime.fromisoformat(payload["exp"]):
            raise HTTPException(status_code=401, detail="QR code expired")

        patient = patients_store.get_by_id(payload["pid"])
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")

        access_level = AccessLevel(payload["al"])
        prescriptions = prescriptions_store.get_by_field("patient_id", payload["pid"])
        prescriptions.sort(key=lambda x: x.get("created_at", ""), reverse=True)

        return build_response(patient, access_level, prescriptions)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid QR code: {str(e)}")


@router.get("/access-levels")
async def get_access_levels():
    """Get access level information."""
    return {level.value: info for level, info in ACCESS_LEVEL_INFO.items()}


#  QR CODE IMAGE GENERATION 

def generate_qr_image(data: str, fill_color: str = "black", back_color: str = "white") -> bytes:
    """Generate QR code image as PNG bytes."""
    qr = qrcode.QRCode(
        version=1,
        error_correction=ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)

    img = qr.make_image(fill_color=fill_color, back_color=back_color)

    # Convert to bytes
    img_bytes = io.BytesIO()
    img.save(img_bytes, format='PNG')
    img_bytes.seek(0)
    return img_bytes.getvalue()


@router.get("/image/{patient_id}/{access_level}")
@limiter.limit("60/minute")
async def get_qr_image(request: Request, patient_id: str, access_level: str):
    """Generate QR code image for patient."""
    try:
        level = AccessLevel(access_level)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid access level")

    qr_token = get_or_create_qr_token(patient_id)

    payload = {"t": qr_token, "al": level.value, "v": "2"}
    payload["sig"] = generate_signature(payload)
    qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()
    qr_data = f"ink2info://qr/{qr_string}"

    # Color based on access level
    colors = {
        "doctor": "#16a34a",      # Green
        "chemist": "#7c3aed",     # Purple
        "paramedic": "#dc2626",   # Red
    }
    fill_color = colors.get(level.value, "#000000")

    img_bytes = generate_qr_image(qr_data, fill_color=fill_color)

    return Response(
        content=img_bytes,
        media_type="image/png",
        headers={
            "Content-Disposition": f"inline; filename=qr_{patient_id}_{access_level}.png",
            "Cache-Control": "public, max-age=3600"
        }
    )


@router.get("/image/universal/{patient_id}")
@limiter.limit("60/minute")
async def get_universal_qr_image(request: Request, patient_id: str):
    """Generate universal QR code image (user selects role on scan)."""
    qr_token = get_or_create_qr_token(patient_id)
    patient = patients_store.get_by_id(patient_id)

    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Universal QR - just contains token, role selected at scan time
    payload = {"t": qr_token, "v": "2", "u": "1"}  # u=1 means universal
    payload["sig"] = generate_signature(payload)
    qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()
    qr_data = f"ink2info://qr/{qr_string}"

    img_bytes = generate_qr_image(qr_data, fill_color="#1e40af")  # Blue for universal

    return Response(
        content=img_bytes,
        media_type="image/png",
        headers={
            "Content-Disposition": f"inline; filename=qr_universal_{patient_id}.png",
            "Cache-Control": "public, max-age=3600"
        }
    )


@router.get("/data/universal/{patient_id}")
@limiter.limit("60/minute")
async def get_universal_qr_data(request: Request, patient_id: str):
    """Get universal QR code data (for client-side rendering)."""
    qr_token = get_or_create_qr_token(patient_id)
    patient = patients_store.get_by_id(patient_id)

    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    payload = {"t": qr_token, "v": "2", "u": "1"}
    payload["sig"] = generate_signature(payload)
    qr_string = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()

    return {
        "qr_data": f"ink2info://qr/{qr_string}",
        "qr_string": qr_string,
        "patient_id": patient_id,
        "patient_name": patient.get("name"),
        "is_universal": True,
        "is_lifetime": True
    }
