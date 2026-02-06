"""
Inference orchestrator for box-by-box extraction.
"""

import logging
import time
from typing import Dict, Any, List, Optional

from PIL import Image

from .model import generate_from_image
from .prompts import get_prompt
from .preprocessing import preprocess_box_image
from .utils import (
    b64_to_pil,
    safe_parse_json,
    calculate_confidence,
    normalize_frequency,
    normalize_duration
)
from .schemas import (
    BoxPayload,
    ExtractOptions,
    EHRResult,
    PatientInfo,
    Vitals,
    HistoryLab,
    Rx,
    Signature,
    ExtractionMeta,
    UncertainField,
    Medication,
    Frequency,
    Duration,
    Schedule,
)

logger = logging.getLogger(__name__)


class InferenceOrchestrator:
    """
    Orchestrates box-by-box inference for prescription extraction.

    Processes each box independently with specialized prompts,
    then merges results into a unified EHR structure.
    """

    def __init__(self, options: Optional[ExtractOptions] = None):
        """
        Initialize orchestrator with options.

        Args:
            options: Extraction options
        """
        self.options = options or ExtractOptions()
        self.timings: Dict[str, int] = {}
        self.raw_outputs: Dict[str, str] = {}

    def process_box(
        self,
        box: BoxPayload,
        preprocess: bool = True
    ) -> Dict[str, Any]:
        """
        Process a single box and extract structured data.

        Args:
            box: Box payload with image
            preprocess: Whether to apply image preprocessing

        Returns:
            Parsed JSON result for this box
        """
        start_time = time.time()

        # Decode image
        image = b64_to_pil(box.image.data_base64)
        logger.info(f"Box {box.id}: Image decoded - size={image.size}, mode={image.mode}")

        # Apply preprocessing
        if preprocess:
            image = preprocess_box_image(image, box.id)
            logger.info(f"Box {box.id}: After preprocessing - size={image.size}, mode={image.mode}")

        # Get box-specific prompt
        prompt = get_prompt(box.id)
        logger.info(f"Box {box.id}: Prompt length={len(prompt)} chars")
        logger.debug(f"Box {box.id}: Full prompt:\n{prompt[:500]}...")

        # Run inference
        logger.info(f"Running inference for box: {box.id}")
        raw_output = generate_from_image(
            image=image,
            prompt=prompt,
            max_new_tokens=self.options.max_new_tokens,
            temperature=0.1,
            do_sample=False
        )

        # Store raw output
        self.raw_outputs[box.id] = raw_output

        # Parse JSON
        parsed, error = safe_parse_json(raw_output)
        if error:
            logger.warning(f"JSON parse error for {box.id}: {error}")

        # Record timing
        elapsed_ms = int((time.time() - start_time) * 1000)
        self.timings[box.id] = elapsed_ms
        logger.info(f"Box {box.id} processed in {elapsed_ms}ms")

        return parsed

    def process_all_boxes(
        self,
        boxes: List[BoxPayload],
        preprocess: bool = True
    ) -> Dict[str, Dict[str, Any]]:
        """
        Process all boxes and return raw results.

        Args:
            boxes: List of box payloads
            preprocess: Whether to apply image preprocessing

        Returns:
            Dict mapping box_id to parsed result
        """
        results = {}

        for box in boxes:
            try:
                result = self.process_box(box, preprocess)
                results[box.id] = result
            except Exception as e:
                logger.error(f"Error processing box {box.id}: {e}")
                results[box.id] = {}

        return results

    def merge_results(self, box_results: Dict[str, Dict[str, Any]]) -> EHRResult:
        """
        Merge individual box results into unified EHR structure.

        Args:
            box_results: Dict mapping box_id to parsed result

        Returns:
            Complete EHR result
        """
        # Build patient info
        patient_data = box_results.get("patient_info", {})
        patient_info = PatientInfo(
            name=patient_data.get("name", ""),
            age=patient_data.get("age", ""),
            sex=patient_data.get("sex", ""),
            phone=patient_data.get("phone", ""),
            address=patient_data.get("address", ""),
            uhid=patient_data.get("uhid", ""),
        )

        # Build vitals
        vitals_data = box_results.get("vitals", {})
        vitals = Vitals(
            bp=vitals_data.get("bp", ""),
            pulse=vitals_data.get("pulse", ""),
            temperature=vitals_data.get("temperature", ""),
            spo2=vitals_data.get("spo2", ""),
            weight=vitals_data.get("weight", ""),
            height=vitals_data.get("height", ""),
            bmi=vitals_data.get("bmi", ""),
        )

        # Build chief complaints
        cc_data = box_results.get("cc", {})
        chief_complaint = cc_data.get("chief_complaint", [])
        if not isinstance(chief_complaint, list):
            chief_complaint = [chief_complaint] if chief_complaint else []

        # Build history/lab
        history_data = box_results.get("history", {})
        history_lab = HistoryLab(
            history=history_data.get("history", []),
            diagnosis=history_data.get("diagnosis", []),
            tests_advised=history_data.get("tests_advised", []),
            lab_findings=history_data.get("lab_findings", []),
        )

        # Build Rx (most complex)
        rx = self._build_rx(box_results.get("rx", {}))

        # Build signature
        sig_data = box_results.get("signature", {})
        signature = Signature(
            doctor_name=sig_data.get("doctor_name", ""),
            reg_no=sig_data.get("reg_no", ""),
            hospital=sig_data.get("hospital", ""),
        )

        # Calculate overall confidence
        uncertain_fields = self._find_uncertain_fields(box_results)
        overall_confidence = self._calculate_overall_confidence(box_results)

        meta = ExtractionMeta(
            language=self.options.language_hint or "en",
            extraction_confidence=overall_confidence,
            uncertain_fields=uncertain_fields,
        )

        return EHRResult(
            patient_info=patient_info,
            vitals=vitals,
            chief_complaint=chief_complaint,
            history_lab=history_lab,
            rx=rx,
            signature=signature,
            meta=meta,
        )

    def _build_rx(self, rx_data: Dict[str, Any]) -> Rx:
        """Build Rx structure from parsed data."""
        medications = []

        raw_meds = rx_data.get("medications", [])
        if not isinstance(raw_meds, list):
            raw_meds = []

        for med_data in raw_meds:
            if not isinstance(med_data, dict):
                continue

            # Parse frequency
            freq_data = med_data.get("frequency", {})
            if isinstance(freq_data, str):
                freq_data = normalize_frequency(freq_data)
            elif isinstance(freq_data, dict):
                # Already structured
                pass
            else:
                freq_data = {}

            frequency = Frequency(
                label=freq_data.get("label", ""),
                times_per_day=freq_data.get("times_per_day"),
                timings=freq_data.get("timings", []),
            )

            # Parse duration
            dur_data = med_data.get("duration", {})
            if isinstance(dur_data, str):
                dur_data = normalize_duration(dur_data)
            elif not isinstance(dur_data, dict):
                dur_data = {}

            duration = Duration(
                value=dur_data.get("value"),
                unit=dur_data.get("unit", ""),
                raw_text=dur_data.get("raw_text", ""),
            )

            # Parse schedule
            sched_data = med_data.get("schedule", {})
            if not isinstance(sched_data, dict):
                sched_data = {}

            schedule = Schedule(
                before_food=sched_data.get("before_food"),
                after_food=sched_data.get("after_food"),
                with_food=sched_data.get("with_food"),
                time_of_day=sched_data.get("time_of_day", []),
            )

            # Build medication
            medication = Medication(
                name=med_data.get("name", ""),
                generic_name=med_data.get("generic_name", ""),
                form=med_data.get("form", ""),
                strength=med_data.get("strength", ""),
                route=med_data.get("route", ""),
                dose=med_data.get("dose", ""),
                frequency=frequency,
                duration=duration,
                schedule=schedule,
                instructions=med_data.get("instructions", ""),
                prn=med_data.get("prn", False),
                taper=med_data.get("taper", []),
                quantity=med_data.get("quantity", ""),
                confidence=med_data.get("confidence", 0.0),
                raw_line=med_data.get("raw_line", ""),
            )
            medications.append(medication)

        return Rx(
            medications=medications,
            instructions=rx_data.get("instructions", []),
            follow_up=rx_data.get("follow_up", ""),
            referral=rx_data.get("referral", ""),
            warnings=rx_data.get("warnings", []),
        )

    def _find_uncertain_fields(
        self,
        box_results: Dict[str, Dict[str, Any]]
    ) -> List[UncertainField]:
        """Identify fields with low confidence."""
        uncertain = []

        # Check medication confidence
        rx_data = box_results.get("rx", {})
        medications = rx_data.get("medications", [])
        for i, med in enumerate(medications):
            if isinstance(med, dict):
                conf = med.get("confidence", 0.0)
                if conf < 0.7:
                    uncertain.append(UncertainField(
                        field=f"rx.medications[{i}].name",
                        reason="low confidence handwriting"
                    ))

        # Check for empty critical fields
        patient = box_results.get("patient_info", {})
        if not patient.get("name"):
            uncertain.append(UncertainField(
                field="patient_info.name",
                reason="name not detected"
            ))

        return uncertain

    def _calculate_overall_confidence(
        self,
        box_results: Dict[str, Dict[str, Any]]
    ) -> float:
        """Calculate overall extraction confidence."""
        confidences = []

        # Check if each box has meaningful content
        for box_id, result in box_results.items():
            if result:
                # Has some content
                confidences.append(0.8)
            else:
                confidences.append(0.3)

        if not confidences:
            return 0.0

        return sum(confidences) / len(confidences)

    def get_debug_info(self) -> Dict[str, Any]:
        """Get debug information from the extraction."""
        return {
            "timings_ms": self.timings.copy(),
            "raw_outputs": self.raw_outputs.copy() if self.options.return_debug else {},
        }


def extract_prescription(
    boxes: List[BoxPayload],
    options: Optional[ExtractOptions] = None
) -> tuple[EHRResult, Dict[str, Any]]:
    """
    Main entry point for prescription extraction.

    Args:
        boxes: List of box payloads with images
        options: Extraction options

    Returns:
        Tuple of (EHRResult, debug_info)
    """
    orchestrator = InferenceOrchestrator(options)

    # Process all boxes
    box_results = orchestrator.process_all_boxes(boxes)

    # Merge into unified result
    ehr_result = orchestrator.merge_results(box_results)

    # Get debug info
    debug_info = orchestrator.get_debug_info()

    return ehr_result, debug_info
