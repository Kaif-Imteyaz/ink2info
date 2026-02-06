/**
 * Canvas utilities for Fabric.js operations.
 *
 * Handles canvas setup, stroke rendering, and image export.
 */

import type { BoxConfig, StrokePoint } from '@/types/ehr';

// Use 'any' for canvas types since Fabric is loaded dynamically
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FabricCanvas = any;

/**
 * Default brush settings.
 */
export const DEFAULT_BRUSH_CONFIG = {
  color: '#000000',
  width: 2,
};

/**
 * Update brush settings on a canvas.
 */
export function updateBrush(
  canvas: FabricCanvas,
  color: string,
  width: number
): void {
  if (canvas?.freeDrawingBrush) {
    canvas.freeDrawingBrush.color = color;
    canvas.freeDrawingBrush.width = width;
  }
}

/**
 * Clear all objects from a canvas.
 */
export function clearCanvas(canvas: FabricCanvas): void {
  canvas.clear();
  canvas.backgroundColor = '#ffffff';
  canvas.renderAll();
}

/**
 * Export canvas as base64 PNG.
 */
export function canvasToBase64(
  canvas: FabricCanvas,
  format: 'png' | 'jpeg' = 'png',
  quality: number = 1
): string {
  const dataUrl = canvas.toDataURL({
    format,
    quality,
    multiplier: 1,
  });

  // Remove data URL prefix to get just base64
  const base64 = dataUrl.split(',')[1];
  return base64;
}

/**
 * Export canvas as data URL.
 */
export function canvasToDataURL(
  canvas: FabricCanvas,
  format: 'png' | 'jpeg' = 'png'
): string {
  return canvas.toDataURL({
    format,
    quality: 1,
    multiplier: 1,
  });
}

/**
 * Get the bounding box of all objects on canvas.
 */
export function getContentBounds(
  canvas: FabricCanvas
): { left: number; top: number; width: number; height: number } | null {
  const objects = canvas.getObjects();

  if (objects.length === 0) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  objects.forEach((obj: any) => {
    const bounds = obj.getBoundingRect();
    minX = Math.min(minX, bounds.left);
    minY = Math.min(minY, bounds.top);
    maxX = Math.max(maxX, bounds.left + bounds.width);
    maxY = Math.max(maxY, bounds.top + bounds.height);
  });

  return {
    left: minX,
    top: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Check if canvas has any content (strokes).
 */
export function hasContent(canvas: FabricCanvas): boolean {
  return canvas.getObjects().length > 0;
}

/**
 * Get stroke count on canvas.
 */
export function getStrokeCount(canvas: FabricCanvas): number {
  return canvas.getObjects().length;
}

/**
 * Remove the last stroke from canvas (undo).
 */
export function undoLastStroke(canvas: FabricCanvas): boolean {
  const objects = canvas.getObjects();
  if (objects.length > 0) {
    const lastObject = objects[objects.length - 1];
    canvas.remove(lastObject);
    canvas.renderAll();
    return true;
  }
  return false;
}

/**
 * Create a combined image of multiple canvases arranged according to box configs.
 * Used to generate the full prescription sheet image.
 */
export async function createCombinedImage(
  boxCanvases: Map<string, FabricCanvas>,
  boxConfigs: BoxConfig[],
  templateWidth: number,
  templateHeight: number
): Promise<string> {
  // Create a temporary canvas for the combined image
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = templateWidth;
  tempCanvas.height = templateHeight;
  const ctx = tempCanvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get 2D context');
  }

  // Fill with white background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, templateWidth, templateHeight);

  // Draw each box's content at its position
  for (const config of boxConfigs) {
    const fabricCanvas = boxCanvases.get(config.id);
    if (fabricCanvas) {
      const dataUrl = canvasToDataURL(fabricCanvas);

      // Load and draw the image
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = dataUrl;
      });

      ctx.drawImage(img, config.x, config.y, config.width, config.height);
    }

    // Draw box border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(config.x, config.y, config.width, config.height);

    // Draw box label
    ctx.fillStyle = '#000000';
    ctx.font = '14px sans-serif';
    ctx.fillText(config.label, config.x + 8, config.y + 20);
  }

  // Return as base64
  return tempCanvas.toDataURL('image/png').split(',')[1];
}

/**
 * Extract stroke points from a Fabric.js path object.
 * Useful for saving/restoring strokes.
 */
export function extractStrokePoints(pathObject: unknown): StrokePoint[] {
  const points: StrokePoint[] = [];
  const path = pathObject as { path?: unknown[][] };

  if (path.path && Array.isArray(path.path)) {
    const now = Date.now();
    path.path.forEach((segment: unknown[], index: number) => {
      if (segment.length >= 3) {
        points.push({
          x: segment[1] as number,
          y: segment[2] as number,
          t: now + index,
        });
      }
    });
  }

  return points;
}

/**
 * Calculate scale factor to fit content within bounds.
 */
export function calculateScaleFactor(
  contentWidth: number,
  contentHeight: number,
  targetWidth: number,
  targetHeight: number
): number {
  const scaleX = targetWidth / contentWidth;
  const scaleY = targetHeight / contentHeight;
  return Math.min(scaleX, scaleY, 1); // Don't scale up, only down
}
