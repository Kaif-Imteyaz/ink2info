'use client';

/**
 * ReviewModal - Displays extracted EHR data for review and editing.
 */

import { useState } from 'react';
import {
  X,
  Check,
  AlertTriangle,
  Download,
  Copy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { EHRResult, Medication } from '@/types/ehr';

interface ReviewModalProps {
  isOpen: boolean;
  result: EHRResult | null;
  onClose: () => void;
  onConfirm: (result: EHRResult) => void;
}

export function ReviewModal({
  isOpen,
  result,
  onClose,
  onConfirm,
}: ReviewModalProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['patient_info', 'rx', 'history_lab'])
  );
  const [editedResult] = useState<EHRResult | null>(null);

  if (!isOpen || !result) return null;

  const data = editedResult || result;
  const confidence = data.meta.extraction_confidence;
  const uncertainFields = data.meta.uncertain_fields;

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const handleCopyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prescription_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatFrequency = (med: Medication) => {
    const freq = med.frequency;
    if (!freq.label) return '-';
    const parts = [freq.label];
    if (freq.timings.length > 0) {
      parts.push(`(${freq.timings.join(', ')})`);
    }
    return parts.join(' ');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 text-gray-900 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Extracted EHR Data
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Review and edit the extracted information before saving
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Confidence indicator */}
        <div className="px-6 py-3 bg-gray-50 border-b flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Confidence:</span>
            <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  confidence >= 0.8
                    ? 'bg-green-500'
                    : confidence >= 0.6
                    ? 'bg-yellow-500'
                    : 'bg-red-500'
                }`}
                style={{ width: `${confidence * 100}%` }}
              />
            </div>
            <span className="text-sm font-medium">
              {Math.round(confidence * 100)}%
            </span>
          </div>

          {uncertainFields.length > 0 && (
            <div className="flex items-center gap-1 text-amber-600">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-sm">
                {uncertainFields.length} uncertain field(s)
              </span>
            </div>
          )}

          <div className="flex-1" />

          <button
            onClick={handleCopyJSON}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-200 rounded"
          >
            <Copy className="w-4 h-4" />
            Copy JSON
          </button>

          <button
            onClick={handleDownloadJSON}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-200 rounded"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Patient Info */}
          {/* <Section
            title="Patient Information"
            id="patient_info"
            isExpanded={expandedSections.has('patient_info')}
            onToggle={() => toggleSection('patient_info')}
          >
            <div className="grid grid-cols-2 gap-4">
              // <Field label="Name" value={data.patient_info.name} />
              <Field label="Age" value={data.patient_info.age} />
              <Field label="Sex" value={data.patient_info.sex} />
              <Field label="Phone" value={data.patient_info.phone} />
              <Field label="Address" value={data.patient_info.address} />
              <Field label="UHID" value={data.patient_info.uhid} />
            </div>
          </Section> */}

          {/* Vitals */}
          <Section
            title="Vitals"
            id="vitals"
            isExpanded={expandedSections.has('vitals')}
            onToggle={() => toggleSection('vitals')}
          >
            <div className="grid grid-cols-4 gap-4">
              <Field label="BP" value={data.vitals.bp} />
              <Field label="Pulse" value={data.vitals.pulse} />
              <Field label="Temp" value={data.vitals.temperature} />
              <Field label="SpO2" value={data.vitals.spo2} />
              <Field label="Weight" value={data.vitals.weight} />
              <Field label="Height" value={data.vitals.height} />
              <Field label="BMI" value={data.vitals.bmi} />
            </div>
          </Section>

          {/* Chief Complaint */}
          <Section
            title="Chief Complaint"
            id="cc"
            isExpanded={expandedSections.has('cc')}
            onToggle={() => toggleSection('cc')}
          >
            {data.chief_complaint.length > 0 ? (
              <ul className="list-disc list-inside space-y-1">
                {data.chief_complaint.map((cc, i) => (
                  <li key={i} className="text-gray-700">
                    {cc}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-400 italic">No complaints recorded</p>
            )}
          </Section>

          {/* History & Lab Reports */}
          <Section
            title="Medical History & Lab Reports"
            id="history_lab"
            isExpanded={expandedSections.has('history_lab')}
            onToggle={() => toggleSection('history_lab')}
          >
            <div className="space-y-4">
              {/* Medical History */}
              {data.history_lab?.history && data.history_lab.history.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-600 mb-2">Medical History</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {data.history_lab.history.map((item, i) => (
                      <li key={i} className="text-gray-700">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Diagnosis */}
              {data.history_lab?.diagnosis && data.history_lab.diagnosis.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-600 mb-2">Diagnosis / Chronic Conditions</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {data.history_lab.diagnosis.map((item, i) => (
                      <li key={i} className="text-gray-700">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tests Advised */}
              {data.history_lab?.tests_advised && data.history_lab.tests_advised.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-600 mb-2">Tests Advised</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {data.history_lab.tests_advised.map((item, i) => (
                      <li key={i} className="text-gray-700">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Lab Findings */}
              {data.history_lab?.lab_findings && data.history_lab.lab_findings.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-600 mb-2">Lab Findings / Reports</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {data.history_lab.lab_findings.map((item, i) => (
                      <li key={i} className="text-gray-700">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Empty state */}
              {(!data.history_lab?.history?.length &&
                !data.history_lab?.diagnosis?.length &&
                !data.history_lab?.tests_advised?.length &&
                !data.history_lab?.lab_findings?.length) && (
                <p className="text-gray-400 italic">No history or lab data recorded</p>
              )}
            </div>
          </Section>

          {/* Rx / Medications */}
          <Section
            title="Prescription (Rx)"
            id="rx"
            isExpanded={expandedSections.has('rx')}
            onToggle={() => toggleSection('rx')}
          >
            {data.rx.medications.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-2 font-medium text-gray-600">Medicine</th>
                      <th className="pb-2 font-medium text-gray-600">Dose</th>
                      <th className="pb-2 font-medium text-gray-600">Frequency</th>
                      <th className="pb-2 font-medium text-gray-600">Duration</th>
                      <th className="pb-2 font-medium text-gray-600">Schedule</th>
                      <th className="pb-2 font-medium text-gray-600 w-16">Conf.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rx.medications.map((med, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-2">
                          <div className="font-medium">{med.name || '-'}</div>
                          {med.strength && (
                            <div className="text-gray-500 text-xs">
                              {med.strength}
                            </div>
                          )}
                        </td>
                        <td className="py-2">{med.dose || '-'}</td>
                        <td className="py-2">{formatFrequency(med)}</td>
                        <td className="py-2">
                          {med.duration.raw_text || '-'}
                        </td>
                        <td className="py-2">
                          {med.schedule.after_food
                            ? 'After food'
                            : med.schedule.before_food
                            ? 'Before food'
                            : '-'}
                        </td>
                        <td className="py-2">
                          <span
                            className={`px-2 py-0.5 rounded text-xs ${
                              med.confidence >= 0.8
                                ? 'bg-green-100 text-green-700'
                                : med.confidence >= 0.6
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {Math.round(med.confidence * 100)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-400 italic">No medications recorded</p>
            )}

            {/* Instructions */}
            {data.rx.instructions.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <h4 className="text-sm font-medium text-gray-600 mb-2">
                  Instructions
                </h4>
                <ul className="list-disc list-inside space-y-1">
                  {data.rx.instructions.map((inst, i) => (
                    <li key={i} className="text-gray-700">
                      {inst}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Follow-up */}
            {data.rx.follow_up && (
              <div className="mt-4 pt-4 border-t">
                <h4 className="text-sm font-medium text-gray-600 mb-1">
                  Follow-up
                </h4>
                <p className="text-gray-700">{data.rx.follow_up}</p>
              </div>
            )}
          </Section>

          {/* Signature */}
          <Section
            title="Doctor / Signature"
            id="signature"
            isExpanded={expandedSections.has('signature')}
            onToggle={() => toggleSection('signature')}
          >
            <div className="grid grid-cols-3 gap-4">
              <Field label="Doctor Name" value={data.signature.doctor_name} />
              <Field label="Reg. No." value={data.signature.reg_no} />
              <Field label="Hospital" value={data.signature.hospital} />
            </div>
          </Section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(data)}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            <Check className="w-4 h-4" />
            Confirm & Save
          </button>
        </div>
      </div>
    </div>
  );
}

// Section component
function Section({
  title,
  id,
  isExpanded,
  onToggle,
  children,
}: {
  title: string;
  id: string;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="border rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100"
      >
        <h3 className="font-medium text-gray-900">{title}</h3>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-gray-500" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-500" />
        )}
      </button>
      {isExpanded && <div className="p-4">{children}</div>}
    </div>
  );
}

// Field component
function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label className="text-xs text-gray-500">{label}</label>
      <div className="text-gray-900 font-medium">
        {value || <span className="text-gray-300 font-normal">-</span>}
      </div>
    </div>
  );
}
