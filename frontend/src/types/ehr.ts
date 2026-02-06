/**
 * TypeScript types for EHR (Electronic Health Record) data structures.
 * Matches the backend schema defined in info.txt.
 */


// Patient & Vitals

export interface PatientInfo {
  name: string;
  age: string;
  sex: string;
  phone: string;
  address: string;
  uhid: string;
}

export interface Vitals {
  bp: string;
  pulse: string;
  temperature: string;
  spo2: string;
  weight: string;
  height: string;
  bmi: string;
}
 
// History & Lab

export interface HistoryLab {
  history: string[];
  diagnosis: string[];
  tests_advised: string[];
  lab_findings: string[];
}


// Medication (Rx)

export interface Frequency {
  label: string; // OD, BD, TDS, QID, HS, SOS, etc.
  times_per_day: number | null;
  timings: string[]; // ["morning", "night"]
}

export interface Duration {
  value: number | null;
  unit: string; // days, weeks, months
  raw_text: string;
}

export interface Schedule {
  before_food: boolean | null;
  after_food: boolean | null;
  with_food: boolean | null;
  time_of_day: string[];
}

export interface TaperStep {
  dose: string;
  frequency: string;
  duration: string;
}

export interface Medication {
  name: string;
  generic_name: string;
  form: string; // tablet, capsule, syrup, injection
  strength: string;
  route: string; // oral, IV, IM, topical
  dose: string;
  frequency: Frequency;
  duration: Duration;
  schedule: Schedule;
  instructions: string;
  prn: boolean;
  taper: TaperStep[];
  quantity: string;
  confidence: number;
  raw_line: string;
}

export interface Rx {
  medications: Medication[];
  instructions: string[];
  follow_up: string;
  referral: string;
  warnings: string[];
}
 
// Signature

export interface Signature {
  doctor_name: string;
  reg_no: string;
  hospital: string;
}

// Metadata

export interface UncertainField {
  field: string;
  reason: string;
}

export interface ExtractionMeta {
  language: string;
  extraction_confidence: number;
  uncertain_fields: UncertainField[];
}

// Complete EHR Result

export interface EHRResult {
  patient_info: PatientInfo;
  vitals: Vitals;
  chief_complaint: string[];
  history_lab: HistoryLab;
  rx: Rx;
  signature: Signature;
  meta: ExtractionMeta;
}

// API Request/Response Types


export interface ImagePayload {
  mime: string;
  data_base64: string;
}

export interface BoxPayload {
  id: string;
  label: string;
  image: ImagePayload;
}

export interface ExtractOptions {
  return_debug?: boolean;
  language_hint?: string;
  strict_json?: boolean;
  max_new_tokens?: number;
}

export interface ExtractRequest {
  request_id: string;
  template_version: string;
  sheet_image: ImagePayload;
  boxes: BoxPayload[];
  options: ExtractOptions;
}

export interface DebugInfo {
  timings_ms: Record<string, number>;
  raw_outputs: Record<string, string | null>;
}

export interface ExtractResponse {
  request_id: string;
  status: 'success' | 'error';
  result: EHRResult;
  debug?: DebugInfo;
}

export interface HealthResponse {
  status: string;
  model: string;
  device: string;
  quantization: string;
  uptime_sec?: number;
}

// Box Registry Types

export interface BoxField {
  name: string;       // Field label to display (e.g., "BP:", "Name:", "CBC:")
  row: number;        // Row position (0-based, for grid layout)
  col: number;        // Column position (0-based)
  colSpan?: number;   // Optional column span (default 1)
}

export interface BoxConfig {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fields?: BoxField[];      // Pre-printed field labels
  fieldLayout?: {
    rows: number;           // Number of rows in grid
    cols: number;           // Number of columns in grid
    rowHeight?: number;     // Height per row (default: auto-calculated)
  };
}

export interface StrokePoint {
  x: number;
  y: number;
  t: number; // timestamp
}

export interface Stroke {
  points: StrokePoint[];
  color: string;
  width: number;
}

export interface BoxData {
  id: string;
  strokes: Stroke[];
}
