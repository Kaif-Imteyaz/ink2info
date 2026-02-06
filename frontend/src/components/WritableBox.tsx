'use client';

/**
 * WritableBox - A single writable box in the prescription template.
 * Uses Fabric.js for canvas-based handwriting input.
 * Supports pre-printed field labels that guide the doctor where to write.
 */

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle, useState } from 'react';
import type { BoxConfig, BoxField } from '@/types/ehr';

// Types for Fabric (loaded dynamically)
type FabricCanvas = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FabricText = any;

interface WritableBoxProps {
  config: BoxConfig;
  isActive?: boolean;
  brushColor?: string;
  brushWidth?: number;
  onFocus?: (boxId: string) => void;
  onStrokeAdded?: (boxId: string) => void;
  /** Pre-filled values for fields - maps field name to value. Used for patient info, signature, etc. */
  prefilledValues?: Record<string, string>;
}

export interface WritableBoxRef {
  getCanvas: () => FabricCanvas | null;
  clear: () => void;
  undo: () => void;
  hasContent: () => boolean;
  toBase64: () => string;
  toDataURL: () => string;
}

export const WritableBox = forwardRef<WritableBoxRef, WritableBoxProps>(
  function WritableBox(
    {
      config,
      isActive = false,
      brushColor = '#000000',
      brushWidth = 2,
      onFocus,
      onStrokeAdded,
      prefilledValues = {},
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fabricRef = useRef<FabricCanvas | null>(null);
    const [isReady, setIsReady] = useState(false);

    // Initialize Fabric canvas (dynamically imported)
    useEffect(() => {
      if (!canvasRef.current) return;

      // Skip if already initialized (React StrictMode runs effects twice)
      if (fabricRef.current) return;

      let isMounted = true;

      // Dynamically import fabric.js (client-side only)
      import('fabric').then((fabricModule) => {
        if (!canvasRef.current || !isMounted) return;

        // Double-check not already initialized
        if (fabricRef.current) return;

        // Fabric v7 exports Canvas and PencilBrush directly
        const Canvas = fabricModule.Canvas;
        const PencilBrush = fabricModule.PencilBrush;
        const FabricTextClass = fabricModule.FabricText || fabricModule.Text;

        // Create Fabric canvas
        const canvas = new Canvas(canvasRef.current, {
          width: config.width,
          height: config.height,
          isDrawingMode: true,
          backgroundColor: '#ffffff',
          selection: false,
        });

        // Add pre-printed field labels if defined
        if (config.fields && config.fieldLayout) {
          const { rows, cols, rowHeight: customRowHeight } = config.fieldLayout;
          const padding = 24; // Space for the box label at top
          const usableHeight = config.height - padding - 10;
          const usableWidth = config.width - 16;
          const rowHeight = customRowHeight || (usableHeight / rows);
          const colWidth = usableWidth / cols;

          config.fields.forEach((field: BoxField) => {
            const x = 15 + (field.col * colWidth);
            const y = padding + (field.row * rowHeight);

            // Determine if this is a section header
            const isHeader = field.name.includes('──');

            // Add field label
            const text = new FabricTextClass(field.name, {
              left: x+20,
              top: y,
              fontSize: isHeader ? 10 : 11,
              fontFamily: 'Arial, sans-serif',
              fill: isHeader ? '#9ca3af' : '#c4b5a4', // Light tan/sepia color for labels
              fontWeight: isHeader ? 'normal' : 'normal',
              fontStyle: isHeader ? 'italic' : 'normal',
              selectable: false,
              evented: false,
              hasControls: false,
              hasBorders: false,
              lockMovementX: true,
              lockMovementY: true,
            });
            canvas.add(text);

            // Add pre-filled value if available (after the label)
            const fieldKey = field.name.replace(':', '').trim();
            const prefilledValue = prefilledValues[fieldKey];
            if (prefilledValue && !isHeader) {
              // Calculate position after the label
              const labelWidth = field.name.length * 6; // Approximate character width
              const valueText = new FabricTextClass(prefilledValue, {
                left: x + 20 + labelWidth + 8, // After label + some spacing
                top: y,
                fontSize: 11,
                fontFamily: 'Arial, sans-serif',
                fill: '#4a5568', // Darker gray for pre-filled values
                fontWeight: 'normal',
                selectable: false,
                evented: false,
                hasControls: false,
                hasBorders: false,
                lockMovementX: true,
                lockMovementY: true,
              });
              canvas.add(valueText);
            }
          });

          // Send all text to back so drawings appear on top
          canvas.getObjects().forEach((obj: FabricText) => {
            if (obj.type === 'text' || obj.type === 'FabricText') {
              canvas.sendObjectToBack(obj);
            }
          });
        }

        // Set up brush
        const brush = new PencilBrush(canvas);
        brush.color = brushColor;
        brush.width = brushWidth;
        canvas.freeDrawingBrush = brush;

        // Listen for stroke completion
        canvas.on('path:created', () => {
          onStrokeAdded?.(config.id);
        });

        fabricRef.current = canvas;
        setIsReady(true);
      });

      // Cleanup
      return () => {
        isMounted = false;
        if (fabricRef.current) {
          fabricRef.current.dispose();
          fabricRef.current = null;
          setIsReady(false);
        }
      };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [config.id, config.width, config.height]);

    // Update brush when props change
    useEffect(() => {
      if (fabricRef.current?.freeDrawingBrush) {
        fabricRef.current.freeDrawingBrush.color = brushColor;
        fabricRef.current.freeDrawingBrush.width = brushWidth;
      }
    }, [brushColor, brushWidth, isReady]);

    // Expose methods via ref
    useImperativeHandle(ref, () => ({
      getCanvas: () => fabricRef.current,

      clear: () => {
        if (fabricRef.current) {
          // Only remove paths (drawings), keep text labels
          const objects = fabricRef.current.getObjects();
          const pathsToRemove = objects.filter((obj: FabricText) => obj.type === 'path');
          pathsToRemove.forEach((path: FabricText) => fabricRef.current.remove(path));
          fabricRef.current.renderAll();
        }
      },

      undo: () => {
        if (fabricRef.current) {
          // Only undo paths (drawings), not text labels
          const objects = fabricRef.current.getObjects();
          const paths = objects.filter((obj: FabricText) => obj.type === 'path');
          if (paths.length > 0) {
            fabricRef.current.remove(paths[paths.length - 1]);
            fabricRef.current.renderAll();
          }
        }
      },

      hasContent: () => {
        // Only count paths as content, not text labels
        const objects = fabricRef.current?.getObjects() ?? [];
        return objects.some((obj: FabricText) => obj.type === 'path');
      },

      toBase64: () => {
        if (!fabricRef.current) return '';
        const dataUrl = fabricRef.current.toDataURL({
          format: 'png',
          quality: 1,
          multiplier: 1,
        });
        return dataUrl.split(',')[1];
      },

      toDataURL: () => {
        if (!fabricRef.current) return '';
        return fabricRef.current.toDataURL({
          format: 'png',
          quality: 1,
          multiplier: 1,
        });
      },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), []);

    const handleClick = useCallback(() => {
      onFocus?.(config.id);
    }, [config.id, onFocus]);

    return (
      <div
        className={`
          absolute overflow-hidden cursor-crosshair
          transition-all duration-150
          ${isActive
            ? 'border-blue-500 shadow-lg ring-2 ring-blue-200'
            : 'border-gray-800 hover:border-gray-600'
          }
        `}
        style={{
          left: config.x,
          top: config.y,
          width: config.width,
          height: config.height,
        }}
        onClick={handleClick}
      >
        {/* Box label */}
        <div
          className={`
            absolute top-0 left-0 px-2 py-0.1 text-xs font-medium z-10
            ${isActive ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700'}
          `}
        >
          {config.label}
        </div>

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          className="touch-none"
          style={{ touchAction: 'none' }}
        />

        {/* Loading state */}
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
            <span className="text-gray-400 text-sm">Loading...</span>
          </div>
        )}
      </div>
    );
  }
);
