"""
Utility functions for Ink2Info backend.
Includes JSON extraction, base64 handling, and validation helpers.
"""

import base64
import json
import re
from io import BytesIO
from typing import Any, Dict, Optional, Tuple

from PIL import Image


def b64_to_pil(data_base64: str) -> Image.Image:
    """
    Convert base64 encoded image data to PIL Image.

    Args:
        data_base64: Base64 encoded image string

    Returns:
        PIL Image in RGB mode
    """
    # Handle data URL format (data:image/png;base64,...)
    if "," in data_base64:
        data_base64 = data_base64.split(",", 1)[1]

    img_bytes = base64.b64decode(data_base64)
    img = Image.open(BytesIO(img_bytes))

    # Convert to RGB if necessary (handles RGBA, L, P modes)
    if img.mode != "RGB":
        img = img.convert("RGB")

    return img


def pil_to_b64(image: Image.Image, format: str = "PNG") -> str:
    """
    Convert PIL Image to base64 encoded string.

    Args:
        image: PIL Image
        format: Output format (PNG, JPEG)

    Returns:
        Base64 encoded image string
    """
    buffer = BytesIO()
    image.save(buffer, format=format)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def extract_json_from_text(text: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Extract JSON block from model output text.

    The model may output extra text before/after JSON.
    This function finds and extracts the JSON block.

    Args:
        text: Raw model output text

    Returns:
        Tuple of (extracted_json_string, error_message)
    """
    if not text:
        return None, "Empty input text"

    # Try to find JSON block between curly braces
    # Handle nested braces by counting
    start_idx = text.find("{")
    if start_idx == -1:
        return None, "No JSON object found (no opening brace)"

    # Find matching closing brace
    brace_count = 0
    end_idx = -1

    for i, char in enumerate(text[start_idx:], start=start_idx):
        if char == "{":
            brace_count += 1
        elif char == "}":
            brace_count -= 1
            if brace_count == 0:
                end_idx = i
                break

    if end_idx == -1:
        return None, "No matching closing brace found"

    json_str = text[start_idx:end_idx + 1]

    # Validate it's actually valid JSON
    try:
        json.loads(json_str)
        return json_str, None
    except json.JSONDecodeError as e:
        return json_str, f"Invalid JSON: {str(e)}"


def safe_parse_json(text: str) -> Tuple[Dict[str, Any], Optional[str]]:
    """
    Safely parse JSON from model output with error handling.

    Args:
        text: Raw model output text

    Returns:
        Tuple of (parsed_dict, error_message)
    """
    json_str, extract_error = extract_json_from_text(text)

    if extract_error and json_str is None:
        return {}, extract_error

    if json_str is None:
        return {}, "No JSON found"

    try:
        parsed = json.loads(json_str)
        if not isinstance(parsed, dict):
            return {}, f"Expected dict, got {type(parsed).__name__}"
        return parsed, None
    except json.JSONDecodeError as e:
        # Try to repair common issues
        repaired = repair_json(json_str)
        if repaired:
            try:
                parsed = json.loads(repaired)
                if isinstance(parsed, dict):
                    return parsed, None
            except json.JSONDecodeError:
                pass
        return {}, f"JSON parse error: {str(e)}"


def repair_json(json_str: str) -> Optional[str]:
    """
    Attempt to repair common JSON errors from model output.

    Args:
        json_str: Potentially malformed JSON string

    Returns:
        Repaired JSON string or None if unrepairable
    """
    if not json_str:
        return None

    repaired = json_str

    # Remove trailing commas before ] or }
    repaired = re.sub(r',\s*}', '}', repaired)
    repaired = re.sub(r',\s*]', ']', repaired)

    # Fix single quotes to double quotes (but not inside strings)
    # This is a simplified fix - may not work for all cases
    repaired = repaired.replace("'", '"')

    # Remove any text after the last }
    last_brace = repaired.rfind("}")
    if last_brace != -1:
        repaired = repaired[:last_brace + 1]

    # Try to validate
    try:
        json.loads(repaired)
        return repaired
    except json.JSONDecodeError:
        return None


def normalize_frequency(freq_str: str) -> Dict[str, Any]:
    """
    Normalize medication frequency string to structured format.

    Args:
        freq_str: Frequency string like "OD", "BD", "1-0-1", etc.

    Returns:
        Dict with label, times_per_day, timings
    """
    freq_str = freq_str.upper().strip()

    # Standard frequency mappings
    freq_map = {
        "OD": {"label": "OD", "times_per_day": 1, "timings": ["morning"]},
        "BD": {"label": "BD", "times_per_day": 2, "timings": ["morning", "night"]},
        "TDS": {"label": "TDS", "times_per_day": 3, "timings": ["morning", "afternoon", "night"]},
        "TID": {"label": "TDS", "times_per_day": 3, "timings": ["morning", "afternoon", "night"]},
        "QID": {"label": "QID", "times_per_day": 4, "timings": ["morning", "noon", "evening", "night"]},
        "HS": {"label": "HS", "times_per_day": 1, "timings": ["night"]},
        "SOS": {"label": "SOS", "times_per_day": None, "timings": []},
        "PRN": {"label": "SOS", "times_per_day": None, "timings": []},
        "STAT": {"label": "STAT", "times_per_day": 1, "timings": []},
        "QOD": {"label": "QOD", "times_per_day": 1, "timings": ["morning"]},
    }

    if freq_str in freq_map:
        return freq_map[freq_str]

    # Pattern-based frequency (1-0-1, 1-1-1, etc.)
    pattern_match = re.match(r'^(\d)-(\d)-(\d)$', freq_str)
    if pattern_match:
        m, a, n = map(int, pattern_match.groups())
        times = m + a + n
        timings = []
        if m > 0:
            timings.append("morning")
        if a > 0:
            timings.append("afternoon")
        if n > 0:
            timings.append("night")

        label = {1: "OD", 2: "BD", 3: "TDS", 4: "QID"}.get(times, f"{times}x/day")
        return {"label": label, "times_per_day": times, "timings": timings}

    # Default: return as-is
    return {"label": freq_str, "times_per_day": None, "timings": []}


def normalize_duration(dur_str: str) -> Dict[str, Any]:
    """
    Normalize medication duration string to structured format.

    Args:
        dur_str: Duration string like "x 5d", "5 days", "1 week", etc.

    Returns:
        Dict with value, unit, raw_text
    """
    if not dur_str:
        return {"value": None, "unit": "", "raw_text": ""}

    dur_str = dur_str.strip()
    raw_text = dur_str

    # Remove leading "x" or "X"
    dur_str = re.sub(r'^[xX]\s*', '', dur_str)

    # Patterns
    patterns = [
        (r'(\d+)\s*d(?:ays?)?', 'days'),
        (r'(\d+)\s*w(?:eeks?)?', 'weeks'),
        (r'(\d+)\s*/\s*52', 'weeks'),  # 2/52 = 2 weeks
        (r'(\d+)\s*/\s*12', 'months'),  # 1/12 = 1 month
        (r'(\d+)\s*m(?:onths?)?', 'months'),
    ]

    for pattern, unit in patterns:
        match = re.search(pattern, dur_str, re.IGNORECASE)
        if match:
            return {"value": int(match.group(1)), "unit": unit, "raw_text": raw_text}

    return {"value": None, "unit": "", "raw_text": raw_text}


def calculate_confidence(text: str, parsed_successfully: bool) -> float:
    """
    Calculate extraction confidence based on various factors.

    Args:
        text: Raw model output
        parsed_successfully: Whether JSON was parsed successfully

    Returns:
        Confidence score between 0.0 and 1.0
    """
    if not parsed_successfully:
        return 0.3

    confidence = 0.7

    # Boost confidence if output seems well-formed
    if text.count("{") == text.count("}"):
        confidence += 0.1

    # Check for uncertainty markers in output
    uncertainty_markers = ["unclear", "illegible", "?", "cannot read", "unsure"]
    for marker in uncertainty_markers:
        if marker.lower() in text.lower():
            confidence -= 0.1

    return max(0.0, min(1.0, confidence))
