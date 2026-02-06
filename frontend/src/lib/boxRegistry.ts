/**
 * Box Registry - Defines the prescription template layout.
 *
 * This registry maps box IDs to their positions and sizes.
 * Uses A4 paper dimensions for standard prescription format.
 */

import { BoxConfig } from '@/types/ehr';

// A4 dimensions at 96 DPI (standard screen resolution)
// A4 = 210mm x 297mm = 794px x 1123px at 96 DPI
export const A4_WIDTH = 794;
export const A4_HEIGHT = 1123;

// Use A4 as base template size
export const TEMPLATE_WIDTH = A4_WIDTH;
export const TEMPLATE_HEIGHT = A4_HEIGHT;

// Header and Footer dimensions (in pixels at 96 DPI)
// 1 inch = 96 pixels at 96 DPI
export const HEADER_HEIGHT = 144; // 1.5 inches for hospital name + doctor info
export const FOOTER_HEIGHT = 29;  // 0.3 inches for footer

// Usable content area (between header and footer)
export const CONTENT_START_Y = HEADER_HEIGHT;
export const CONTENT_END_Y = A4_HEIGHT - FOOTER_HEIGHT;
export const CONTENT_HEIGHT = CONTENT_END_Y - CONTENT_START_Y;

// Padding and margins (scaled for A4)
const OUTER_PADDING = 24;
const BOX_GAP = 12;

// Column widths (two-column layout)
const LEFT_COL_WIDTH = Math.floor((TEMPLATE_WIDTH - OUTER_PADDING * 2 - BOX_GAP) * 0.4); // 40% for left
const RIGHT_COL_WIDTH = Math.floor((TEMPLATE_WIDTH - OUTER_PADDING * 2 - BOX_GAP) * 0.6); // 60% for right
const LEFT_COL_X = OUTER_PADDING;
const RIGHT_COL_X = OUTER_PADDING + LEFT_COL_WIDTH + BOX_GAP;

// Box heights (calculated to fit in content area)
const VITALS_HEIGHT = 160;
const PATIENT_INFO_HEIGHT = 90;
const CC_HEIGHT = 100;
const HISTORY_HEIGHT = CONTENT_HEIGHT - VITALS_HEIGHT - BOX_GAP - 60; // Fill remaining left column
const RX_HEIGHT = 340;
const SIGNATURE_HEIGHT = 60;

export const BOX_CONFIGS: BoxConfig[] = [
  {
    id: 'vitals',
    label: 'Vitals',
    x: LEFT_COL_X,
    y: CONTENT_START_Y,
    width: LEFT_COL_WIDTH,
    height: VITALS_HEIGHT,
    fieldLayout: { rows: 3, cols: 2 },
    fields: [
      { name: 'BP:', row: 0, col: 0 },
      { name: 'SpO2:', row: 0, col: 1 },
      { name: 'Wt:', row: 1, col: 0 },
      { name: 'Ht:', row: 1, col: 1 },
      { name: 'Temp:', row: 2, col: 0 },
      { name: 'BMI:', row: 2, col: 1 },
    ],
  },
  {
    id: 'patient_info',
    label: 'Patient Info',
    x: RIGHT_COL_X,
    y: CONTENT_START_Y,
    width: RIGHT_COL_WIDTH,
    height: PATIENT_INFO_HEIGHT,
    fieldLayout: { rows: 2, cols: 3 },
    fields: [
      { name: 'Name:', row: 0, col: 0, colSpan: 2 },
      { name: 'Date:', row: 0, col: 2 },
      { name: 'Age:', row: 1, col: 0 },
      { name: 'Sex:', row: 1, col: 1 },
      { name: 'ID:', row: 1, col: 2 },
    ],
  },
  {
    id: 'cc',
    label: 'CC (Chief Complaint)',
    x: RIGHT_COL_X,
    y: CONTENT_START_Y + PATIENT_INFO_HEIGHT + BOX_GAP,
    width: RIGHT_COL_WIDTH,
    height: CC_HEIGHT,
  },
  {
    id: 'history',
    label: 'Medical History / Lab Reports',
    x: LEFT_COL_X,
    y: CONTENT_START_Y + VITALS_HEIGHT + BOX_GAP,
    width: LEFT_COL_WIDTH,
    height: HISTORY_HEIGHT,
    fieldLayout: { rows: 10, cols: 2 },
    fields: [
      // Medical History section
      { name: 'Past History:', row: 0, col: 0, colSpan: 2 },
      { name: 'Chronic:', row: 1, col: 0, colSpan: 2 },
      // Lab Reports section header
      { name: '── Lab Reports ──', row: 3, col: 0, colSpan: 2 },
      { name: 'CBC:', row: 4, col: 0 },
      { name: 'VitD:', row: 4, col: 1 },
      { name: 'Chol:', row: 5, col: 0 },
      { name: 'Sugar:', row: 5, col: 1 },
      { name: 'HbA1c:', row: 6, col: 0 },
      { name: 'TSH:', row: 6, col: 1 },
      { name: 'LFT:', row: 7, col: 0 },
      { name: 'KFT:', row: 7, col: 1 },
    ],
  },
  {
    id: 'rx',
    label: 'Rx',
    x: RIGHT_COL_X,
    y: CONTENT_START_Y + PATIENT_INFO_HEIGHT + BOX_GAP + CC_HEIGHT + BOX_GAP,
    width: RIGHT_COL_WIDTH,
    height: RX_HEIGHT+260,
  },
  {
    id: 'signature',
    label: 'Signature',
    x: RIGHT_COL_X,
    y: CONTENT_START_Y + PATIENT_INFO_HEIGHT + BOX_GAP + CC_HEIGHT + BOX_GAP + RX_HEIGHT + BOX_GAP +260,
    width: RIGHT_COL_WIDTH,
    height: SIGNATURE_HEIGHT,
    fieldLayout: { rows: 1, cols: 2 },
    fields: [
      { name: 'Doctor:', row: 0, col: 0 },
      { name: 'Date:', row: 0, col: 1 },
    ],
  },
];

/**
 * Get a box config by ID.
 */
export function getBoxConfig(id: string): BoxConfig | undefined {
  return BOX_CONFIGS.find((box) => box.id === id);
}

/**
 * Get all box IDs.
 */
export function getBoxIds(): string[] {
  return BOX_CONFIGS.map((box) => box.id);
}

/**
 * Scale box coordinates to a target size.
 */
export function scaleBoxConfig(
  box: BoxConfig,
  targetWidth: number,
  targetHeight: number
): BoxConfig {
  const scaleX = targetWidth / TEMPLATE_WIDTH;
  const scaleY = targetHeight / TEMPLATE_HEIGHT;

  return {
    ...box,
    x: Math.round(box.x * scaleX),
    y: Math.round(box.y * scaleY),
    width: Math.round(box.width * scaleX),
    height: Math.round(box.height * scaleY),
  };
}

/**
 * Scale all box configs to a target size.
 */
export function scaleAllBoxConfigs(
  targetWidth: number,
  targetHeight: number
): BoxConfig[] {
  return BOX_CONFIGS.map((box) =>
    scaleBoxConfig(box, targetWidth, targetHeight)
  );
}

/**
 * Check if a point is inside a box.
 */
export function isPointInBox(
  x: number,
  y: number,
  box: BoxConfig
): boolean {
  return (
    x >= box.x &&
    x <= box.x + box.width &&
    y >= box.y &&
    y <= box.y + box.height
  );
}

/**
 * Find which box contains a point.
 */
export function findBoxAtPoint(
  x: number,
  y: number,
  boxes: BoxConfig[] = BOX_CONFIGS
): BoxConfig | undefined {
  return boxes.find((box) => isPointInBox(x, y, box));
}

/**
 * Zoom levels available
 */
export const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const DEFAULT_ZOOM = 1;
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
