"""
Pydantic schemas for Ink2Info API request/response models.
Based on the EHR schema defined in info.txt.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

 
# Request Models

class ImagePayload(BaseModel):
    """Base64 encoded image with MIME type."""
    mime: str = Field(default="image/png", description="Image MIME type")
    data_base64: str = Field(..., description="Base64 encoded image data")


class BoxPayload(BaseModel):
    """A single box region with its image."""
    id: str = Field(..., description="Box identifier (e.g., 'rx', 'vitals')")
    label: str = Field(..., description="Human-readable label")
    image: ImagePayload = Field(..., description="Cropped box image")


class ExtractOptions(BaseModel):
    """Options for extraction request."""
    return_debug: bool = Field(default=False, description="Include debug info in response")
    language_hint: Optional[str] = Field(default="en", description="Language hint for OCR")
    strict_json: bool = Field(default=True, description="Enforce strict JSON output")
    max_new_tokens: int = Field(default=768, ge=64, le=2048, description="Max tokens for generation")


class ExtractRequest(BaseModel):
    """Main extraction request payload."""
    request_id: str = Field(..., description="Unique request identifier")
    template_version: str = Field(default="prescription-v1", description="Template version")
    sheet_image: ImagePayload = Field(..., description="Full prescription sheet image")
    boxes: List[BoxPayload] = Field(..., description="Individual box images")
    options: ExtractOptions = Field(default_factory=ExtractOptions)


# EHR Schema Models (Response)


class PatientInfo(BaseModel):
    """Patient demographic information."""
    name: str = ""
    age: str = ""
    sex: str = ""
    phone: str = ""
    address: str = ""
    uhid: str = ""


class Vitals(BaseModel):
    """Patient vital signs."""
    bp: str = ""
    pulse: str = ""
    temperature: str = ""
    spo2: str = ""
    weight: str = ""
    height: str = ""
    bmi: str = ""


class HistoryLab(BaseModel):
    """Medical history and lab findings."""
    history: List[str] = Field(default_factory=list)
    diagnosis: List[str] = Field(default_factory=list)
    tests_advised: List[str] = Field(default_factory=list)
    lab_findings: List[str] = Field(default_factory=list)


class Frequency(BaseModel):
    """Medication frequency details."""
    label: str = ""  # OD, BD, TDS, QID, HS, SOS, etc.
    times_per_day: Optional[int] = None
    timings: List[str] = Field(default_factory=list)  # ["morning", "night"]


class Duration(BaseModel):
    """Medication duration."""
    value: Optional[int] = None
    unit: str = ""  # days, weeks, months
    raw_text: str = ""


class Schedule(BaseModel):
    """Medication schedule (timing relative to food)."""
    before_food: Optional[bool] = None
    after_food: Optional[bool] = None
    with_food: Optional[bool] = None
    time_of_day: List[str] = Field(default_factory=list)


class TaperStep(BaseModel):
    """A single step in a tapering schedule."""
    dose: str = ""
    frequency: str = ""
    duration: str = ""


class Medication(BaseModel):
    """A single medication entry."""
    name: str = ""
    generic_name: str = ""
    form: str = ""  # tablet, capsule, syrup, injection
    strength: str = ""
    route: str = ""  # oral, IV, IM, topical
    dose: str = ""
    frequency: Frequency = Field(default_factory=Frequency)
    duration: Duration = Field(default_factory=Duration)
    schedule: Schedule = Field(default_factory=Schedule)
    instructions: str = ""
    prn: bool = False  # as needed
    taper: List[TaperStep] = Field(default_factory=list)
    quantity: str = ""
    confidence: float = 0.0
    raw_line: str = ""


class Rx(BaseModel):
    """Prescription (Rx) section."""
    medications: List[Medication] = Field(default_factory=list)
    instructions: List[str] = Field(default_factory=list)
    follow_up: str = ""
    referral: str = ""
    warnings: List[str] = Field(default_factory=list)


class Signature(BaseModel):
    """Doctor signature details."""
    doctor_name: str = ""
    reg_no: str = ""
    hospital: str = ""


class UncertainField(BaseModel):
    """Information about a field with low confidence."""
    field: str = Field(..., description="Field path (e.g., 'rx.medications[0].name')")
    reason: str = Field(default="", description="Reason for uncertainty")


class ExtractionMeta(BaseModel):
    """Metadata about the extraction."""
    language: str = "en"
    extraction_confidence: float = 0.0
    uncertain_fields: List[UncertainField] = Field(default_factory=list)


class EHRResult(BaseModel):
    """Complete EHR extraction result."""
    patient_info: PatientInfo = Field(default_factory=PatientInfo)
    vitals: Vitals = Field(default_factory=Vitals)
    chief_complaint: List[str] = Field(default_factory=list)
    history_lab: HistoryLab = Field(default_factory=HistoryLab)
    rx: Rx = Field(default_factory=Rx)
    signature: Signature = Field(default_factory=Signature)
    meta: ExtractionMeta = Field(default_factory=ExtractionMeta)

 
# Response Models


class DebugInfo(BaseModel):
    """Debug information for development."""
    timings_ms: Dict[str, int] = Field(default_factory=dict)
    raw_outputs: Dict[str, Optional[str]] = Field(default_factory=dict)


class ExtractResponse(BaseModel):
    """Extraction API response."""
    request_id: str
    status: str = "success"
    result: EHRResult = Field(default_factory=EHRResult)
    debug: Optional[DebugInfo] = None


class HealthResponse(BaseModel):
    """Health check response."""
    status: str = "ok"
    model: str = ""
    device: str = ""
    quantization: str = ""
    uptime_sec: Optional[int] = None


class ErrorResponse(BaseModel):
    """Error response."""
    request_id: Optional[str] = None
    status: str = "error"
    error: str
    detail: Optional[str] = None
