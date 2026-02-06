"""external account integration routes (mock)."""
from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import List
from datetime import datetime
import uuid
import random

from database import external_accounts_store, patients_store

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)

PROVIDERS = {
    "1mg": {"name": "1mg", "description": "Online Pharmacy & Healthcare", "color": "#ff6f61"},
    "lalpath": {"name": "Lal PathLabs", "description": "Diagnostic & Pathology Services", "color": "#e31837"},
    "maxlab": {"name": "Max Lab", "description": "Healthcare Diagnostics", "color": "#00a651"},
    "practo": {"name": "Practo", "description": "Doctor Consultations & Health Records", "color": "#4a90d9"}
}


class ConnectRequest(BaseModel):
    patient_id: str
    provider: str


def generate_mock_data(provider: str) -> dict:
    """Generate mock data for provider."""
    if provider == "1mg":
        return {
            "type": "order",
            "date": datetime.utcnow().isoformat(),
            "order_id": f"1MG-{uuid.uuid4().hex[:8].upper()}",
            "items": random.sample(["Metformin 500mg", "Paracetamol", "Vitamin D3"], 2),
            "total": random.randint(200, 1500),
            "status": "delivered"
        }
    elif provider == "lalpath":
        return {
            "type": "lab_report",
            "date": datetime.utcnow().isoformat(),
            "report_id": f"LAL-{uuid.uuid4().hex[:8].upper()}",
            "tests": [{"name": "CBC", "result": "Normal"}, {"name": "Blood Sugar", "result": "126 mg/dL"}],
            "center": "Lal PathLabs - Main Branch"
        }
    elif provider == "maxlab":
        return {
            "type": "lab_report",
            "date": datetime.utcnow().isoformat(),
            "report_id": f"MAX-{uuid.uuid4().hex[:8].upper()}",
            "tests": [{"name": "Liver Function", "result": "Normal"}],
            "center": "Max Healthcare"
        }
    else:
        return {
            "type": "consultation",
            "date": datetime.utcnow().isoformat(),
            "consultation_id": f"PRC-{uuid.uuid4().hex[:8].upper()}",
            "doctor": f"Dr. {random.choice(['Sharma', 'Gupta', 'Singh'])}",
            "diagnosis": "General checkup"
        }


@router.get("/providers")
async def get_providers():
    """Get available providers."""
    return PROVIDERS


@router.post("/connect")
@limiter.limit("10/minute")
async def connect_account(request: Request, data: ConnectRequest):
    """Connect external account."""
    if data.provider not in PROVIDERS:
        raise HTTPException(status_code=400, detail="Invalid provider")

    patient = patients_store.get_by_id(data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    existing = external_accounts_store.query({"patient_id": data.patient_id, "provider": data.provider})
    if existing:
        raise HTTPException(status_code=400, detail="Account already connected")

    account = {
        "id": str(uuid.uuid4()),
        "patient_id": data.patient_id,
        "provider": data.provider,
        "connected_at": datetime.utcnow().isoformat(),
        "last_sync": None,
        "sync_data": []
    }

    return external_accounts_store.create(account)


@router.delete("/disconnect/{account_id}")
@limiter.limit("10/minute")
async def disconnect_account(request: Request, account_id: str):
    """Disconnect external account."""
    if not external_accounts_store.delete(account_id):
        raise HTTPException(status_code=404, detail="Account not found")
    return {"message": "Account disconnected"}


@router.post("/sync/{provider}")
@limiter.limit("10/minute")
async def sync_provider(request: Request, provider: str, patient_id: str):
    """Sync provider data (mock)."""
    accounts = external_accounts_store.query({"patient_id": patient_id, "provider": provider})
    if not accounts:
        raise HTTPException(status_code=404, detail="Account not connected")

    account = accounts[0]
    new_data = generate_mock_data(provider)
    sync_data = account.get("sync_data", [])
    sync_data.append(new_data)

    external_accounts_store.update(account["id"], {
        "last_sync": datetime.utcnow().isoformat(),
        "sync_data": sync_data
    })

    return {"message": "Sync completed", "new_data": new_data}


@router.get("/patient/{patient_id}")
@limiter.limit("30/minute")
async def get_patient_external_data(request: Request, patient_id: str):
    """Get all external data for patient."""
    patient = patients_store.get_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    accounts = external_accounts_store.get_by_field("patient_id", patient_id)
    result = {}

    for account in accounts:
        result[account["provider"]] = {
            "connected": True,
            "provider_info": PROVIDERS.get(account["provider"], {}),
            "last_sync": account.get("last_sync"),
            "data": account.get("sync_data", [])
        }

    for provider, info in PROVIDERS.items():
        if provider not in result:
            result[provider] = {"connected": False, "provider_info": info, "last_sync": None, "data": []}

    return result


@router.get("/patient/{patient_id}/connected")
@limiter.limit("30/minute")
async def get_connected_accounts(request: Request, patient_id: str):
    """Get connected accounts for patient."""
    return external_accounts_store.get_by_field("patient_id", patient_id)
