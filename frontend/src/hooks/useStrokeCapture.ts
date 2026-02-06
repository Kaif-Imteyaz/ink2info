/**
 * Hook for capturing strokes from canvas interactions.
 *
 * Normalizes pointer events (mouse, touch, stylus) into a unified format.
 */

import { useCallback, useRef, useState } from 'react';
import type { Stroke, StrokePoint } from '@/types/ehr';

interface UseStrokeCaptureOptions {
  color?: string;
  width?: number;
  onStrokeComplete?: (stroke: Stroke) => void;
}

interface UseStrokeCaptureReturn {
  isDrawing: boolean;
  currentStroke: StrokePoint[];
  strokes: Stroke[];
  startStroke: (x: number, y: number) => void;
  continueStroke: (x: number, y: number) => void;
  endStroke: () => void;
  undo: () => Stroke | undefined;
  clear: () => void;
  setColor: (color: string) => void;
  setWidth: (width: number) => void;
}

export function useStrokeCapture(
  options: UseStrokeCaptureOptions = {}
): UseStrokeCaptureReturn {
  const {
    color: initialColor = '#000000',
    width: initialWidth = 2,
    onStrokeComplete,
  } = options;

  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<StrokePoint[]>([]);

  const colorRef = useRef(initialColor);
  const widthRef = useRef(initialWidth);

  const startStroke = useCallback((x: number, y: number) => {
    setIsDrawing(true);
    setCurrentStroke([{ x, y, t: Date.now() }]);
  }, []);

  const continueStroke = useCallback((x: number, y: number) => {
    if (!isDrawing) return;

    setCurrentStroke((prev) => [...prev, { x, y, t: Date.now() }]);
  }, [isDrawing]);

  const endStroke = useCallback(() => {
    if (!isDrawing) return;

    setIsDrawing(false);

    if (currentStroke.length > 1) {
      const stroke: Stroke = {
        points: currentStroke,
        color: colorRef.current,
        width: widthRef.current,
      };

      setStrokes((prev) => [...prev, stroke]);
      onStrokeComplete?.(stroke);
    }

    setCurrentStroke([]);
  }, [isDrawing, currentStroke, onStrokeComplete]);

  const undo = useCallback((): Stroke | undefined => {
    let removed: Stroke | undefined;

    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      removed = prev[prev.length - 1];
      return prev.slice(0, -1);
    });

    return removed;
  }, []);

  const clear = useCallback(() => {
    setStrokes([]);
    setCurrentStroke([]);
    setIsDrawing(false);
  }, []);

  const setColor = useCallback((color: string) => {
    colorRef.current = color;
  }, []);

  const setWidth = useCallback((width: number) => {
    widthRef.current = width;
  }, []);

  return {
    isDrawing,
    currentStroke,
    strokes,
    startStroke,
    continueStroke,
    endStroke,
    undo,
    clear,
    setColor,
    setWidth,
  };
}

/**
 * Normalize pointer event to get x, y coordinates relative to element.
 */
export function getPointerPosition(
  event: React.PointerEvent | PointerEvent,
  element: HTMLElement
): { x: number; y: number } {
  const rect = element.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

/**
 * Check if the pointer event is from a stylus/pen.
 */
export function isStylus(event: React.PointerEvent | PointerEvent): boolean {
  return event.pointerType === 'pen';
}

/**
 * Get pressure from pointer event (0-1, where supported).
 */
export function getPressure(event: React.PointerEvent | PointerEvent): number {
  return event.pressure || 0.5;
}
