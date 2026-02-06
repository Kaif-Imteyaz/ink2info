/**
 * API client for Ink2Info backend.
 *
 * Handles communication with the Python FastAPI backend.
 */

import type {
  ExtractRequest,
  ExtractResponse,
  HealthResponse,
  BoxPayload,
  ExtractOptions,
  EHRResult,
} from '@/types/ehr';

// API configuration - Two separate backends
// Model API: ML inference (/v1/extract, /health)
const MODEL_API_URL = process.env.NEXT_PUBLIC_MODEL_API_URL || 'http://localhost:8000';

// Web API: Auth, CRUD, QR, etc. (/api/*)
const WEB_API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

// Legacy support
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || WEB_API_URL;

//  PRIVACY CONFIGURATION 
// Box IDs that contain PHI (Protected Health Information) and should NOT be sent to LLM
// These are excluded from inference to prevent data leakage
const PHI_BOX_IDS = ['patient_info'] as const;

// Fields to anonymize in extracted data before storage/display
const PHI_FIELDS = [
  'patient_name',
  'patient_id',
  'phone',
  'email',
  'address',
  'aadhaar',
  'insurance_id',
  'uhid',
] as const;

/**
 * Generate a unique request ID.
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Check Model API health status.
 */
export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${MODEL_API_URL}/health`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Extract EHR data from prescription images.
 *
 * @param sheetImageBase64 - Full prescription sheet image (base64)
 * @param boxImages - Map of box ID to base64 image
 * @param options - Extraction options
 */
export async function extractPrescription(
  sheetImageBase64: string,
  boxImages: Map<string, string>,
  options: ExtractOptions = {}
): Promise<ExtractResponse> {
  const requestId = generateRequestId();

  // Build box payloads - EXCLUDE PHI boxes from LLM inference
  const boxes: BoxPayload[] = [];
  const boxLabels: Record<string, string> = {
    vitals: 'Vitals',
    patient_info: 'Patient Info',
    cc: 'CC (Chief Complaint)',
    history: 'Medical History / Lab Reports',
    rx: 'R/x',
    signature: 'Signature',
  };

  boxImages.forEach((imageBase64, boxId) => {
    // Skip PHI boxes - they should not be sent to the LLM
    if (PHI_BOX_IDS.includes(boxId as typeof PHI_BOX_IDS[number])) {
      console.log(`[Privacy] Excluding box '${boxId}' from LLM inference`);
      return;
    }

    boxes.push({
      id: boxId,
      label: boxLabels[boxId] || boxId,
      image: {
        mime: 'image/png',
        data_base64: imageBase64,
      },
    });
  });

  // Build request
  const request: ExtractRequest = {
    request_id: requestId,
    template_version: 'prescription-v1',
    sheet_image: {
      mime: 'image/png',
      data_base64: sheetImageBase64,
    },
    boxes,
    options: {
      return_debug: options.return_debug ?? false,
      language_hint: options.language_hint ?? 'en',
      strict_json: options.strict_json ?? true,
      max_new_tokens: options.max_new_tokens ?? 768,
    },
  };

  // Send request to Model API
  const response = await fetch(`${MODEL_API_URL}/v1/extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `Extraction failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Extract prescription via the Next.js API route (proxied).
 * Use this for production to avoid CORS issues.
 */
export async function extractPrescriptionViaProxy(
  sheetImageBase64: string,
  boxImages: Map<string, string>,
  options: ExtractOptions = {}
): Promise<ExtractResponse> {
  const requestId = generateRequestId();

  // Build box payloads - EXCLUDE PHI boxes from LLM inference
  const boxes: BoxPayload[] = [];
  const boxLabels: Record<string, string> = {
    vitals: 'Vitals',
    patient_info: 'Patient Info',
    cc: 'CC (Chief Complaint)',
    history: 'Medical History / Lab Reports',
    rx: 'R/x',
    signature: 'Signature',
  };

  boxImages.forEach((imageBase64, boxId) => {
    // Skip PHI boxes - they should not be sent to the LLM
    if (PHI_BOX_IDS.includes(boxId as typeof PHI_BOX_IDS[number])) {
      console.log(`[Privacy] Excluding box '${boxId}' from LLM inference`);
      return;
    }

    boxes.push({
      id: boxId,
      label: boxLabels[boxId] || boxId,
      image: {
        mime: 'image/png',
        data_base64: imageBase64,
      },
    });
  });

  // Build request
  const request: ExtractRequest = {
    request_id: requestId,
    template_version: 'prescription-v1',
    sheet_image: {
      mime: 'image/png',
      data_base64: sheetImageBase64,
    },
    boxes,
    options: {
      return_debug: options.return_debug ?? false,
      language_hint: options.language_hint ?? 'en',
      strict_json: options.strict_json ?? true,
      max_new_tokens: options.max_new_tokens ?? 768,
    },
  };

  // Send to local API route
  const response = await fetch('/api/extract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `Extraction failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Helper to convert File to base64.
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Format medication for display.
 */
export function formatMedication(med: {
  name: string;
  strength?: string;
  dose?: string;
  frequency?: { label?: string };
  duration?: { raw_text?: string };
}): string {
  const parts = [med.name];

  if (med.strength) parts.push(med.strength);
  if (med.dose) parts.push(med.dose);
  if (med.frequency?.label) parts.push(med.frequency.label);
  if (med.duration?.raw_text) parts.push(med.duration.raw_text);

  return parts.join(' ');
}

//  WEB API HELPERS 

/**
 * Get the Web API base URL.
 */
export function getWebApiUrl(): string {
  return WEB_API_URL;
}

/**
 * Get the Model API base URL.
 */
export function getModelApiUrl(): string {
  return MODEL_API_URL;
}

/**
 * Make a request to the Web API.
 */
export async function webApiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${WEB_API_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `API request failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Check Web API health status.
 */
export async function checkWebApiHealth(): Promise<{ status: string }> {
  return webApiFetch('/health');
}

//  PRIVACY & DATA STORAGE 

/**
 * Anonymize EHR result by removing/masking PHI fields.
 * The anonymized data is safe to store and process.
 * Patient identity is preserved via patient_id link, not in the EHR data itself.
 */
export function anonymizeEHRResult(ehrData: EHRResult): EHRResult {
  // Deep clone to avoid mutating original
  const anonymized: EHRResult = JSON.parse(JSON.stringify(ehrData));

  // Redact patient identifying information but keep clinical demographics (age, sex)
  if (anonymized.patient_info) {
    anonymized.patient_info.name = '[REDACTED]';
    anonymized.patient_info.phone = '[REDACTED]';
    anonymized.patient_info.address = '[REDACTED]';
    anonymized.patient_info.uhid = '[REDACTED]';
  }

  return anonymized;
}

/**
 * Prescription save payload for database storage.
 */
export interface PrescriptionSavePayload {
  patient_id: string;
  doctor_id?: string;
  ehr_data: EHRResult;           // Anonymized clinical data
  front_image_base64: string;     // Full prescription image (stored securely)
  back_image_base64?: string;     // Back page if exists
  created_at: string;
  metadata?: {
    template_version?: string;
    extraction_confidence?: number;
  };
}

/**
 * Save prescription to database.
 * - Stores anonymized EHR JSON
 * - Stores prescription images
 * - Links to patient via patient_id (no PHI in EHR data)
 */
export async function savePrescription(
  patientId: string,
  doctorId: string | undefined,
  ehrData: EHRResult,
  frontImage: string,
  backImage?: string
): Promise<{ id: string; success: boolean }> {
  // Anonymize clinical data before storage
  const anonymizedEHR = anonymizeEHRResult(ehrData);

  const payload: PrescriptionSavePayload = {
    patient_id: patientId,
    doctor_id: doctorId,
    ehr_data: anonymizedEHR,
    front_image_base64: frontImage,
    back_image_base64: backImage,
    created_at: new Date().toISOString(),
    metadata: {
      template_version: 'prescription-v1',
    },
  };

  try {
    // Use the with-images endpoint for full prescription storage
    const response = await webApiFetch<{ id: string; success: boolean; message?: string }>(
      '/api/prescriptions/with-images',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return response;
  } catch (error) {
    console.error('[SavePrescription] Failed to save:', error);
    throw error;
  }
}

/**
 * Get prescriptions for a patient (returns anonymized EHR + images).
 */
export async function getPatientPrescriptions(
  patientId: string
): Promise<PrescriptionSavePayload[]> {
  return webApiFetch<PrescriptionSavePayload[]>(
    `/api/patients/${patientId}/prescriptions`
  );
}

/**
 * Check if a box ID contains PHI and should be excluded from LLM.
 */
export function isPHIBox(boxId: string): boolean {
  return PHI_BOX_IDS.includes(boxId as typeof PHI_BOX_IDS[number]);
}
