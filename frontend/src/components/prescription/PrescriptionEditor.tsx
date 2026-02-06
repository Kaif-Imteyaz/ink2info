'use client';

/**
 * PrescriptionEditor
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { WritableBox, WritableBoxRef } from '../WritableBox';
import { PatientInfoPanel } from './PatientInfoPanel';
import { ReviewModal } from '../ReviewModal';
import {
  BOX_CONFIGS,
  TEMPLATE_WIDTH,
  TEMPLATE_HEIGHT,
  HEADER_HEIGHT,
  FOOTER_HEIGHT,
  DEFAULT_ZOOM,
  MIN_ZOOM,
  MAX_ZOOM,
} from '@/lib/boxRegistry';
import { extractPrescription, savePrescription, anonymizeEHRResult } from '@/lib/api';
import type { EHRResult } from '@/types/ehr';
import html2canvas from 'html2canvas';
import {
  Pen,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Undo2,
  Redo2,
  Eraser,
  Trash2,
  Save,
  Image,
  FileJson,
  Loader2,
  Mail,
  ChevronLeft,
  ChevronRight,
  Printer,
  ArrowLeft,
} from 'lucide-react';

// Back page box configurations
const BACK_PAGE_BOXES = [
  { id: 'back_rx', label: 'Additional Rx', x: 24, y: 144, width: 746, height: 300 },
  { id: 'back_vitals', label: 'Additional Vitals', x: 24, y: 456, width: 360, height: 200 },
  { id: 'back_history', label: 'Additional History', x: 396, y: 456, width: 374, height: 200 },
  { id: 'back_notes', label: 'Notes / Instructions', x: 24, y: 668, width: 746, height: 200 },
  { id: 'back_date', label: 'Follow-up Date', x: 24, y: 880, width: 360, height: 80 },
];

const BRUSH_WIDTHS = [1, 2, 3, 4, 6];
const BRUSH_COLORS = [
  { value: '#000000', label: 'Black' },
  { value: '#1e40af', label: 'Blue' },
  { value: '#dc2626', label: 'Red' },
  { value: '#16a34a', label: 'Green' },
];

interface PatientData {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  uhid?: string;
  blood_type?: string;
  allergens?: { substance: string; reaction: string; severity: string }[];
  current_medications?: string[];
  chronic_conditions?: string[];
  emergency_contacts?: { name: string; phone: string; relationship: string }[];
}

interface DoctorData {
  id: string;
  name: string;
  registration_number?: string;
  hospital?: string;
  specialization?: string;
}

interface PrescriptionEditorProps {
  patient: PatientData;
  doctor?: DoctorData;
  onSave?: (data: { ehrData: EHRResult; frontImage: string; backImage?: string }) => void;
  onEmail?: (email: string, data: { ehrData: EHRResult; frontImage: string; backImage?: string }) => void;
}

export function PrescriptionEditor({ patient, doctor, onSave, onEmail }: PrescriptionEditorProps) {
  // Page state
  const [currentPage, setCurrentPage] = useState<'front' | 'back'>('front');

  // Drawing state
  const [activeBox, setActiveBox] = useState<string>('patient_info');
  const [brushWidth, setBrushWidth] = useState(2);
  const [brushColor, setBrushColor] = useState('#000000');
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);

  // Processing state
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [extractedResult, setExtractedResult] = useState<EHRResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailAddress, setEmailAddress] = useState('');

  // Page preview thumbnails
  const [frontPreview, setFrontPreview] = useState<string>('');
  const [backPreview, setBackPreview] = useState<string>('');

  // Refs
  const frontBoxRefs = useRef<Map<string, WritableBoxRef>>(new Map());
  const backBoxRefs = useRef<Map<string, WritableBoxRef>>(new Map());
  const frontPageRef = useRef<HTMLDivElement>(null);
  const backPageRef = useRef<HTMLDivElement>(null);

  // Captured images for save
  const [capturedImages, setCapturedImages] = useState<{ front?: string; back?: string }>({});

  // Update previews periodically
  useEffect(() => {
    const updatePreviews = async () => {
      if (frontPageRef.current) {
        try {
          const canvas = await html2canvas(frontPageRef.current, { scale: 0.15, useCORS: true, backgroundColor: '#fff' });
          setFrontPreview(canvas.toDataURL('image/png'));
        } catch (e) { /* ignore */ }
      }
      if (backPageRef.current) {
        try {
          const canvas = await html2canvas(backPageRef.current, { scale: 0.15, useCORS: true, backgroundColor: '#fff' });
          setBackPreview(canvas.toDataURL('image/png'));
        } catch (e) { /* ignore */ }
      }
    };

    const interval = setInterval(updatePreviews, 3000);
    updatePreviews();
    return () => clearInterval(interval);
  }, []);

  // Get pre-filled values for specific boxes
  // Patient info and signature are pre-filled from patient/doctor data (not sent to LLM)
  const getPrefilledValues = useCallback((boxId: string): Record<string, string> => {
    const today = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY format

    if (boxId === 'patient_info') {
      return {
        'Name': patient.name || '',
        'Date': today,
        'Age': patient.age || '',
        'Sex': patient.sex || '',
        'ID': patient.uhid || patient.id || '',
      };
    }

    if (boxId === 'signature') {
      const doctorName = doctor?.name?.startsWith('Dr.') ? doctor.name : `Dr. ${doctor?.name || ''}`;
      return {
        'Doctor': doctorName.trim(),
        'Date': today,
      };
    }

    return {};
  }, [patient, doctor]);

  const setBoxRef = useCallback((id: string, ref: WritableBoxRef | null, page: 'front' | 'back') => {
    const refs = page === 'front' ? frontBoxRefs : backBoxRefs;
    if (ref) {
      refs.current.set(id, ref);
    } else {
      refs.current.delete(id);
    }
  }, []);

  const handleStrokeAdded = useCallback((boxId: string) => {
    setActiveBox(boxId);
  }, []);

  // Zoom handlers
  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.25, MAX_ZOOM));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 0.25, MIN_ZOOM));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(DEFAULT_ZOOM);
  }, []);

  // Drawing actions
  const handleUndo = useCallback(() => {
    const refs = currentPage === 'front' ? frontBoxRefs : backBoxRefs;
    const boxRef = refs.current.get(activeBox);
    if (boxRef) {
      boxRef.undo();
    }
  }, [activeBox, currentPage]);

  const handleClear = useCallback(() => {
    const refs = currentPage === 'front' ? frontBoxRefs : backBoxRefs;
    const boxRef = refs.current.get(activeBox);
    if (boxRef) {
      boxRef.clear();
    }
  }, [activeBox, currentPage]);

  const handleClearAll = useCallback(() => {
    if (window.confirm('Clear all boxes on this page? This cannot be undone.')) {
      const refs = currentPage === 'front' ? frontBoxRefs : backBoxRefs;
      refs.current.forEach((ref) => ref.clear());
    }
  }, [currentPage]);

  // Capture page as image
  const capturePageImage = async (page: 'front' | 'back'): Promise<string> => {
    const pageRef = page === 'front' ? frontPageRef : backPageRef;
    if (!pageRef.current) return '';

    try {
      const canvas = await html2canvas(pageRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      return canvas.toDataURL('image/png').split(',')[1];
    } catch (err) {
      console.error('Failed to capture page:', err);
      return '';
    }
  };

  // Extract and Save
  const handleExtractAndSave = useCallback(async () => {
    setIsExtracting(true);
    setError(null);

    try {
      const boxImages = new Map<string, string>();
      let hasContent = false;

      frontBoxRefs.current.forEach((ref, id) => {
        if (ref.hasContent()) {
          hasContent = true;
          boxImages.set(id, ref.toBase64());
        }
      });

      backBoxRefs.current.forEach((ref, id) => {
        if (ref.hasContent()) {
          hasContent = true;
          boxImages.set(id, ref.toBase64());
        }
      });

      if (!hasContent) {
        setError('Please write something in at least one box');
        setIsExtracting(false);
        return;
      }

      const frontImage = await capturePageImage('front');
      const backImage = await capturePageImage('back');
      setCapturedImages({ front: frontImage, back: backImage });

      const firstBoxWithContent = Array.from(boxImages.entries())[0];
      const sheetImage = firstBoxWithContent?.[1] || '';

      const response = await extractPrescription(sheetImage, boxImages, { return_debug: true });

      if (response.status === 'success') {
        setExtractedResult(response.result);
        setShowReview(true);
      } else {
        setError('Extraction failed. Please try again.');
      }
    } catch (err) {
      console.error('Extraction error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred during extraction');
    } finally {
      setIsExtracting(false);
    }
  }, []);

  // Save without extraction (just image)
  const handleSaveSnapshot = useCallback(async () => {
    setIsSaving(true);
    try {
      const frontImage = await capturePageImage('front');
      const backImage = await capturePageImage('back');

      const downloadImage = (base64: string, filename: string) => {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${base64}`;
        link.download = filename;
        link.click();
      };

      if (frontImage) downloadImage(frontImage, `prescription_front_${Date.now()}.png`);
      if (backImage) downloadImage(backImage, `prescription_back_${Date.now()}.png`);
    } catch (err) {
      setError('Failed to save snapshot');
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Print prescription - both pages
  const handlePrint = useCallback(async () => {
    if (!frontPageRef.current) return;

    try {
      // Capture both pages
      const frontCanvas = await html2canvas(frontPageRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });

      let backCanvas: HTMLCanvasElement | null = null;
      if (backPageRef.current) {
        backCanvas = await html2canvas(backPageRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        });
      }

      // Create print iframe (hidden)
      const printFrame = document.createElement('iframe');
      printFrame.style.position = 'fixed';
      printFrame.style.right = '0';
      printFrame.style.bottom = '0';
      printFrame.style.width = '0';
      printFrame.style.height = '0';
      printFrame.style.border = 'none';
      document.body.appendChild(printFrame);

      const printDoc = printFrame.contentDocument || printFrame.contentWindow?.document;
      if (!printDoc) {
        setError('Failed to create print document');
        document.body.removeChild(printFrame);
        return;
      }

      printDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Prescription - ${patient.name}</title>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              @media print {
                @page { size: A4; margin: 5mm; }
                .page { page-break-after: always; }
                .page:last-child { page-break-after: auto; }
              }
              body { font-family: Arial, sans-serif; }
              .page {
                display: flex;
                justify-content: center;
                align-items: flex-start;
                padding: 10px;
              }
              img { max-width: 100%; height: auto; }
            </style>
          </head>
          <body>
            <div class="page"><img src="${frontCanvas.toDataURL('image/png')}" /></div>
            ${backCanvas ? `<div class="page"><img src="${backCanvas.toDataURL('image/png')}" /></div>` : ''}
          </body>
        </html>
      `);
      printDoc.close();

      // Wait for images to load then print
      printFrame.onload = () => {
        setTimeout(() => {
          printFrame.contentWindow?.print();
          // Remove iframe after print dialog closes
          setTimeout(() => {
            document.body.removeChild(printFrame);
          }, 1000);
        }, 100);
      };
    } catch (err) {
      console.error('Print error:', err);
      setError('Failed to print prescription');
    }
  }, [patient.name]);

  const handleConfirmResult = useCallback(async (result: EHRResult) => {
    try {
      // Save to database with anonymized EHR data linked to patient
      // PHI is redacted in ehr_data but linked via patient.id
      await savePrescription(
        patient.id,
        doctor?.id,
        result,  // Will be anonymized inside savePrescription
        capturedImages.front || '',
        capturedImages.back
      );
      console.log('[Privacy] Prescription saved with anonymized EHR data, linked to patient:', patient.id);
    } catch (err) {
      console.error('Failed to save prescription to database:', err);
      // Continue even if DB save fails - still call onSave callback
    }

    // Call parent callback with original (non-anonymized) data for immediate display
    if (onSave) {
      onSave({
        ehrData: result,
        frontImage: capturedImages.front || '',
        backImage: capturedImages.back,
      });
    }
    setShowReview(false);
    setExtractedResult(null);
  }, [onSave, capturedImages, patient.id, doctor?.id]);

  const handleSendEmail = useCallback(async () => {
    if (!emailAddress || !extractedResult) return;
    if (onEmail) {
      onEmail(emailAddress, {
        ehrData: extractedResult,
        frontImage: capturedImages.front || '',
        backImage: capturedImages.back,
      });
    }
    setShowEmailModal(false);
    setEmailAddress('');
  }, [emailAddress, extractedResult, onEmail, capturedImages]);

  const currentBoxes = currentPage === 'front' ? BOX_CONFIGS : BACK_PAGE_BOXES;
  const activeBoxLabel = currentBoxes.find(b => b.id === activeBox)?.label;
  const scaledWidth = TEMPLATE_WIDTH * zoom;
  const scaledHeight = TEMPLATE_HEIGHT * zoom;

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] bg-gray-100">
      {/* Top Header Bar with Tools on Right */}
      <div className="bg-white border-b shadow-sm px-4 py-2 flex items-center justify-between">
        {/* Left: Back Button + Patient Info */}
        <Link
          href={`/doctor/patient/${patient.id}`}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          title="Back to patient"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <span className="text-lg font-bold text-blue-600">{patient.name?.charAt(0)}</span>
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">{patient.name}</h2>
            <p className="text-xs text-gray-500">
              {patient.age} yrs, {patient.sex} | UHID: {patient.uhid || 'N/A'}
            </p>
          </div>
        </div>

        {/* Center: Page Navigation + Date/Time */}
        <div className="flex items-center gap-4">
          {/* Page Navigation */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-1 py-1">
            <button
              onClick={() => setCurrentPage('front')}
              disabled={currentPage === 'front'}
              className={`p-1.5 rounded transition-colors ${currentPage === 'front' ? 'opacity-30 cursor-not-allowed' : 'hover:bg-gray-200'
                }`}
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4 text-gray-600" />
            </button>
            <span className="px-3 py-1 text-sm font-medium text-gray-700 min-w-[60px] text-center">
              {currentPage === 'front' ? '1' : '2'} / 2
            </span>
            <button
              onClick={() => setCurrentPage('back')}
              disabled={currentPage === 'back'}
              className={`p-1.5 rounded transition-colors ${currentPage === 'back' ? 'opacity-30 cursor-not-allowed' : 'hover:bg-gray-200'
                }`}
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4 text-gray-600" />
            </button>
          </div>

          {/* Date & Time */}
          <div className="text-xs text-gray-500 text-right">
            <div className="font-medium">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
            <div>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>

          {/* Active Box Indicator */}
          {activeBoxLabel && (
            <div className="px-3 py-1 bg-blue-50 rounded-full">
              <span className="text-xs text-blue-600 font-medium">Active: {activeBoxLabel}</span>
            </div>
          )}
        </div>

        {/* Right: Tools */}
        <div className="flex items-center gap-1">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 px-2 border-r border-gray-200">
            <button onClick={handleZoomOut} className="p-2 hover:bg-gray-100 rounded" title="Zoom Out">
              <ZoomOut className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={handleZoomReset} className="px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded min-w-[45px]" title="Reset Zoom">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={handleZoomIn} className="p-2 hover:bg-gray-100 rounded" title="Zoom In">
              <ZoomIn className="w-4 h-4 text-gray-600" />
            </button>
          </div>

          {/* Undo/Redo */}
          <div className="flex items-center gap-1 px-2 border-r border-gray-200">
            <button onClick={handleUndo} className="p-2 hover:bg-gray-100 rounded" title="Undo">
              <Undo2 className="w-4 h-4 text-gray-600" />
            </button>
            <button className="p-2 hover:bg-gray-100 rounded opacity-50 cursor-not-allowed" title="Redo (coming soon)">
              <Redo2 className="w-4 h-4 text-gray-400" />
            </button>
          </div>

          {/* Clear */}
          <div className="flex items-center gap-1 px-2 border-r border-gray-200">
            <button onClick={handleClear} className="p-2 hover:bg-gray-100 rounded" title="Clear Active Box">
              <Eraser className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={handleClearAll} className="p-2 hover:bg-red-50 rounded" title="Clear All">
              <Trash2 className="w-4 h-4 text-red-500" />
            </button>
          </div>

          {/* Save/Export */}
          <div className="flex items-center gap-2 pl-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition-colors"
              title="Print Prescription"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>

            <button
              onClick={handleSaveSnapshot}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition-colors disabled:opacity-50"
              title="Export as Image"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Image className="w-4 h-4" />}
              <span>Image</span>
            </button>

            <button
              onClick={handleExtractAndSave}
              disabled={isExtracting}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium text-white transition-colors disabled:opacity-50"
              title="Extract & Save"
            >
              {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4" />}
              <span>Save</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel: Drawing Tools + Page Gallery */}
        <div className="w-24 bg-white border-r flex flex-col">
          {/* Drawing Tools */}
          <div className="p-3 border-b">
            <div className="flex items-center gap-2 mb-3">
              <Pen className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-medium text-gray-700">Pen</span>
            </div>

            {/* Brush Width */}
            <div className="mb-3">
              <span className="text-[10px] text-gray-400 block mb-1">Width</span>
              <div className="flex flex-wrap gap-1">
                {BRUSH_WIDTHS.map((w) => (
                  <button
                    key={w}
                    onClick={() => setBrushWidth(w)}
                    className={`w-7 h-7 rounded flex items-center justify-center ${brushWidth === w ? 'bg-blue-100 ring-1 ring-blue-300' : 'hover:bg-gray-100'
                      }`}
                  >
                    <div className="rounded-full bg-gray-800" style={{ width: w * 2, height: w * 2 }} />
                  </button>
                ))}
              </div>
            </div>

            {/* Brush Color */}
            <div>
              <span className="text-[10px] text-gray-400 block mb-1">Color</span>
              <div className="flex flex-wrap gap-1">
                {BRUSH_COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setBrushColor(c.value)}
                    className={`w-7 h-7 rounded flex items-center justify-center ${brushColor === c.value ? 'ring-2 ring-offset-1 ring-blue-400' : 'hover:scale-110'
                      }`}
                    title={c.label}
                  >
                    <div className="w-5 h-5 rounded-full border border-gray-200" style={{ backgroundColor: c.value }} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Page Gallery */}
          <div className="flex-1 p-3 overflow-auto">
            <span className="text-[10px] text-gray-400 block mb-2">Pages</span>

            {/* Page 1 Preview */}
            <button
              onClick={() => setCurrentPage('front')}
              className={`w-full mb-2 rounded-lg overflow-hidden border-2 transition-all ${currentPage === 'front' ? 'border-blue-500 shadow-md' : 'border-gray-200 hover:border-gray-300'
                }`}
            >
              <div className="relative">
                {frontPreview ? (
                  <img src={frontPreview} alt="Page 1" className="w-full h-auto" />
                ) : (
                  <div className="w-full aspect-[794/1123] bg-gray-100 flex items-center justify-center">
                    <span className="text-xs text-gray-400">Page 1</span>
                  </div>
                )}
                <div className={`absolute bottom-0 left-0 right-0 py-1 text-[10px] font-medium ${currentPage === 'front' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                  }`}>
                  Front
                </div>
              </div>
            </button>

            {/* Page 2 Preview */}
            <button
              onClick={() => setCurrentPage('back')}
              className={`w-full rounded-lg overflow-hidden border-2 transition-all ${currentPage === 'back' ? 'border-blue-500 shadow-md' : 'border-gray-200 hover:border-gray-300'
                }`}
            >
              <div className="relative">
                {backPreview ? (
                  <img src={backPreview} alt="Page 2" className="w-full h-auto" />
                ) : (
                  <div className="w-full aspect-[794/1123] bg-gray-100 flex items-center justify-center">
                    <span className="text-xs text-gray-400">Page 2</span>
                  </div>
                )}
                <div className={`absolute bottom-0 left-0 right-0 py-1 text-[10px] font-medium ${currentPage === 'back' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                  }`}>
                  Back
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Center: Main Canvas */}
        <div className="flex-1 overflow-auto p-4 bg-gray-200">
          {/* Error message */}
          {error && (
            <div className="mb-4 mx-auto max-w-xl px-4 py-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
              <button onClick={() => setError(null)} className="ml-2 text-red-500 hover:text-red-700">Dismiss</button>
            </div>
          )}

          <div className="mx-auto" style={{ maxWidth: scaledWidth + 40 }}>
            {/* Front Page */}
            <div style={{ display: currentPage === 'front' ? 'block' : 'none' }}>
              <div
                ref={frontPageRef}
                className="relative bg-white rounded-lg shadow-xl border border-gray-300 mx-auto"
                style={{
                  width: TEMPLATE_WIDTH,
                  height: TEMPLATE_HEIGHT,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top center',
                }}
              >
                {/* Hospital Header */}
                <div
                  className="absolute top-0 left-0 right-0 border-b-2 border-gray-300 bg-gradient-to-b from-blue-50 to-white"
                  style={{ height: HEADER_HEIGHT }}
                >
                  <div className="h-full flex flex-col items-center justify-center px-6">
                    <h1 className="text-xl font-bold text-blue-800 tracking-wide">
                      {doctor?.hospital || 'A.I.I.M.S HOSPITAL'}
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5">AIIMS, New Delhi, Delhi 110029 India</p>
                    <h2 className="text-sm font-medium text-gray-700 mt-1">OPD Department</h2>
                    <div className="mt-1 text-center">
                      <h2 className="text-base font-semibold text-gray-800">
                        {doctor?.name?.startsWith('Dr.') ? doctor.name : `Dr. ${doctor?.name || 'Doctor'}`}
                      </h2>
                      <p className="text-xs text-gray-600">
                        {doctor?.specialization || 'General Medicine'} | Reg. No: {doctor?.registration_number || 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Writable boxes */}
                {BOX_CONFIGS.map((config) => (
                  <WritableBox
                    key={config.id}
                    ref={(ref) => setBoxRef(config.id, ref, 'front')}
                    config={config}
                    isActive={activeBox === config.id && currentPage === 'front'}
                    brushColor={brushColor}
                    brushWidth={brushWidth}
                    onFocus={setActiveBox}
                    onStrokeAdded={handleStrokeAdded}
                    prefilledValues={getPrefilledValues(config.id)}
                  />
                ))}

                {/* Footer */}
                <div
                  className="absolute bottom-0 left-0 right-0 border-t border-gray-200 bg-gray-50 flex items-center justify-between px-4"
                  style={{ height: FOOTER_HEIGHT }}
                >
                  <span className="text-[10px] text-gray-400">This prescription is valid for 30 days</span>
                  <span className="text-[10px] text-gray-400">Page 1 of 2</span>
                </div>
              </div>
            </div>

            {/* Back Page */}
            <div style={{ display: currentPage === 'back' ? 'block' : 'none' }}>
              <div
                ref={backPageRef}
                className="relative bg-white rounded-lg shadow-xl border border-gray-300 mx-auto"
                style={{
                  width: TEMPLATE_WIDTH,
                  height: TEMPLATE_HEIGHT,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top center',
                }}
              >
                {/* Back page header */}
                <div
                  className="absolute top-0 left-0 right-0 border-b-2 border-gray-300 bg-gradient-to-b from-gray-50 to-white"
                  style={{ height: HEADER_HEIGHT }}
                >
                  <div className="h-full flex flex-col items-center justify-center px-6">
                    <h1 className="text-lg font-bold text-gray-700">CONTINUATION SHEET</h1>
                    <p className="text-sm text-gray-500 mt-1">Patient: {patient.name} | UHID: {patient.uhid || 'N/A'}</p>
                    <p className="text-xs text-gray-400 mt-1">Date: {new Date().toLocaleDateString("en-GB")}</p>
                  </div>
                </div>

                {/* Back page writable boxes */}
                {BACK_PAGE_BOXES.map((config) => (
                  <WritableBox
                    key={config.id}
                    ref={(ref) => setBoxRef(config.id, ref, 'back')}
                    config={config}
                    isActive={activeBox === config.id && currentPage === 'back'}
                    brushColor={brushColor}
                    brushWidth={brushWidth}
                    onFocus={setActiveBox}
                    onStrokeAdded={handleStrokeAdded}
                  />
                ))}

                {/* Footer */}
                <div
                  className="absolute bottom-0 left-0 right-0 border-t border-gray-200 bg-gray-50 flex items-center justify-between px-4"
                  style={{ height: FOOTER_HEIGHT }}
                >
                  <span className="text-[10px] text-gray-400">
                    {doctor?.name?.startsWith('Dr.') ? doctor.name : `Dr. ${doctor?.name || 'Doctor'}`}
                  </span>
                  <span className="text-[10px] text-gray-400">Page 2 of 2</span>
                </div>
              </div>
            </div>

            {/* Spacer */}
            <div style={{ height: scaledHeight - TEMPLATE_HEIGHT + 40 }} />
          </div>
        </div>

        {/* Right Panel - Patient Info */}
        <PatientInfoPanel patient={patient} />
      </div>

      {/* Review Modal */}
      <ReviewModal
        isOpen={showReview}
        result={extractedResult}
        onClose={() => { setShowReview(false); setExtractedResult(null); }}
        onConfirm={handleConfirmResult}
      />

      {/* Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Send Prescription via Email</h3>
            <input
              type="email"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              placeholder="Enter email address"
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900 mb-4"
            />
            <div className="flex gap-3">
              <button onClick={() => setShowEmailModal(false)} className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={handleSendEmail}
                disabled={!emailAddress}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
