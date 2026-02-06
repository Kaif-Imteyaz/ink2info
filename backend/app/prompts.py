"""
Per-box prompts for MedGemma inference.
Each box type has a specialized prompt optimized for that content type.
"""

# Patient Info Box Prompt
PATIENT_INFO_PROMPT = """You are a medical document OCR system. Extract patient details from this handwritten content.

Return ONLY valid JSON in this exact format:
{
  "name": "",
  "age": "",
  "sex": "",
  "phone": "",
  "address": "",
  "uhid": ""
}

Rules:
- Extract only what is clearly written
- If a field is unclear or missing, leave it as empty string ""
- Do NOT hallucinate or guess values
- Sex should be "M", "F", or "Other" if specified
- Age can include units like "45 years" or just "45"
"""

# Vitals Box Prompt
VITALS_PROMPT = """You are a medical document OCR system. Extract vital signs from this handwritten content.

Return ONLY valid JSON in this exact format:
{
  "bp": "",
  "pulse": "",
  "temperature": "",
  "spo2": "",
  "weight": "",
  "height": "",
  "bmi": ""
}

Rules:
- BP format: "120/80 mmHg" or "120/80"
- Pulse: include units if written (e.g., "72 bpm")
- Temperature: include units (e.g., "98.6 F" or "37 C")
- SpO2: percentage (e.g., "98%")
- Weight/Height: include units if written
- Do NOT hallucinate numbers - only extract what is clearly visible
- If unclear, leave as empty string ""
"""

# Chief Complaint Box Prompt
CC_PROMPT = """You are a medical document OCR system. Extract chief complaints (symptoms) from this handwritten content.

Return ONLY valid JSON in this exact format:
{
  "chief_complaint": []
}

Rules:
- Extract each symptom/complaint as a separate list item
- Keep the original wording when possible
- Common abbreviations: SOB = shortness of breath, HA = headache, N/V = nausea/vomiting
- If unclear, still try to extract readable text
- Return empty list [] if nothing is written
"""

# Medical History / Lab Reports Box Prompt
HISTORY_PROMPT = """You are a medical document OCR system. Extract medical history, diagnosis, tests advised, and lab findings from this handwritten content.

Return ONLY valid JSON in this exact format:
{
  "history": [],
  "diagnosis": [],
  "tests_advised": [],
  "lab_findings": []
}

Rules:
- "history": Past medical history, chronic conditions, surgeries, allergies
- "diagnosis": Current diagnosis or working diagnosis
- "tests_advised": Tests ordered (CBC, LFT, X-ray, etc.)
- "lab_findings": Results of any tests mentioned
- Extract each item as a separate list entry
- Common abbreviations: DM = Diabetes, HTN = Hypertension, CAD = Coronary Artery Disease
- If a section is empty, return empty list []
"""

# Rx (Prescription) Box Prompt - Most important and complex
RX_PROMPT = """You are a medical prescription OCR system. Extract medications from this handwritten Rx.

Return ONLY valid JSON in this exact format:
{
  "medications": [
    {
      "name": "",
      "generic_name": "",
      "form": "",
      "strength": "",
      "route": "",
      "dose": "",
      "frequency": {
        "label": "",
        "times_per_day": null,
        "timings": []
      },
      "duration": {
        "value": null,
        "unit": "",
        "raw_text": ""
      },
      "schedule": {
        "before_food": null,
        "after_food": null,
        "with_food": null,
        "time_of_day": []
      },
      "instructions": "",
      "prn": false,
      "taper": [],
      "quantity": "",
      "confidence": 0.8,
      "raw_line": ""
    }
  ],
  "instructions": [],
  "follow_up": "",
  "referral": "",
  "warnings": []
}

FREQUENCY NORMALIZATION RULES:
- OD = Once daily, times_per_day: 1, timings: ["morning"]
- BD = Twice daily, times_per_day: 2, timings: ["morning", "night"]
- TDS = Three times daily, times_per_day: 3, timings: ["morning", "afternoon", "night"]
- QID = Four times daily, times_per_day: 4
- HS = At bedtime, times_per_day: 1, timings: ["night"]
- SOS = As needed, times_per_day: null, prn: true
- STAT = Immediately, times_per_day: 1
- QOD = Every other day

PATTERN CONVERSION:
- "1-0-1" = BD, timings: ["morning", "night"]
- "1-1-1" = TDS, timings: ["morning", "afternoon", "night"]
- "0-0-1" = OD, timings: ["night"]
- "1-0-0" = OD, timings: ["morning"]

SCHEDULE:
- "AF" or "PC" = after_food: true
- "BF" or "AC" = before_food: true
- "WF" = with_food: true

DURATION:
- "x 5d" or "5 days" = value: 5, unit: "days"
- "x 1w" or "1 week" = value: 1, unit: "weeks"
- "x 2/52" = value: 2, unit: "weeks"

COMMON MEDICINE ABBREVIATIONS:
- Tab = Tablet, Cap = Capsule, Syr = Syrup, Inj = Injection
- PCM = Paracetamol, Amox = Amoxicillin

CRITICAL RULES:
- Extract the raw_line as written before parsing
- If medicine name is unclear, still extract what you can read
- Do NOT invent or hallucinate medicine names
- Set confidence based on clarity (0.0 to 1.0)
- Include ALL medications visible, even if partially readable
"""

# Signature Box Prompt
SIGNATURE_PROMPT = """You are a medical document OCR system. Extract doctor/signature details from this handwritten content.

Return ONLY valid JSON in this exact format:
{
  "doctor_name": "",
  "reg_no": "",
  "hospital": ""
}

Rules:
- "doctor_name": Doctor's name (may include "Dr." prefix)
- "reg_no": Registration number, license number, or medical council ID
- "hospital": Clinic or hospital name if written
- If any field is not visible or unclear, leave as empty string ""
- Do NOT hallucinate information
"""

# Mapping of box IDs to their prompts
BOX_PROMPTS = {
    "patient_info": PATIENT_INFO_PROMPT,
    "vitals": VITALS_PROMPT,
    "cc": CC_PROMPT,
    "history": HISTORY_PROMPT,
    "rx": RX_PROMPT,
    "signature": SIGNATURE_PROMPT,
}

# Default prompt for unknown box types
DEFAULT_PROMPT = """Extract all readable text and structured information from this handwritten content.
Return the information as valid JSON.
Do not hallucinate or guess - only extract what is clearly visible."""


def get_prompt(box_id: str) -> str:
    """Get the appropriate prompt for a box type."""
    return BOX_PROMPTS.get(box_id, DEFAULT_PROMPT)
