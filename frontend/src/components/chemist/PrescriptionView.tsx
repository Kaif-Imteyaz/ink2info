'use client';

import React from 'react';

interface QRAccessData {
  success: boolean;
  access_level: string;
  patient_name: string;
  gender?: string;
  prescription?: {
    medications: any[];
    instructions?: string;
    follow_up?: string;
  };
  doctor_name?: string;
  last_vitals?: {
    bp?: string;
    pulse?: string;
    temperature?: string;
    spo2?: string;
  };
}

interface PrescriptionViewProps {
  data: QRAccessData;
  onClose: () => void;
}

export function PrescriptionView({ data, onClose }: PrescriptionViewProps) {
  if (!data.success) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="text-center py-8">
          <svg className="w-16 h-16 mx-auto text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Invalid or Expired QR Code</h3>
          <p className="text-gray-500 mb-4">The QR code could not be verified. Please ask the patient to generate a new one.</p>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Scan Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-blue-50 border-b flex items-center justify-between">
        <div>
          <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full uppercase">
            {data.access_level} Access
          </span>
          <h2 className="text-lg font-semibold text-gray-900 mt-2">Prescription Details</h2>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-6">
        {/* Patient Info */}
        <div className="flex items-center gap-4 mb-6 pb-6 border-b">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
            <span className="text-2xl font-bold text-gray-600">
              {data.patient_name.charAt(0)}
            </span>
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">{data.patient_name}</h3>
            <p className="text-gray-500">{data.gender || 'Gender not specified'}</p>
          </div>
        </div>

        {/* Doctor Info */}
        {data.doctor_name && (
          <div className="mb-6">
            <h4 className="text-sm font-medium text-gray-500 mb-2">Prescribed By</h4>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span className="font-medium text-gray-900">{data.doctor_name}</span>
            </div>
          </div>
        )}

        {/* Vitals */}
        {data.last_vitals && Object.keys(data.last_vitals).length > 0 && (
          <div className="mb-6">
            <h4 className="text-sm font-medium text-gray-500 mb-3">Last Vitals</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {data.last_vitals.bp && (
                <div className="p-3 bg-red-50 rounded-lg">
                  <p className="text-xs text-red-600">Blood Pressure</p>
                  <p className="text-lg font-bold text-red-700">{data.last_vitals.bp}</p>
                </div>
              )}
              {data.last_vitals.pulse && (
                <div className="p-3 bg-pink-50 rounded-lg">
                  <p className="text-xs text-pink-600">Pulse</p>
                  <p className="text-lg font-bold text-pink-700">{data.last_vitals.pulse} bpm</p>
                </div>
              )}
              {data.last_vitals.temperature && (
                <div className="p-3 bg-orange-50 rounded-lg">
                  <p className="text-xs text-orange-600">Temperature</p>
                  <p className="text-lg font-bold text-orange-700">{data.last_vitals.temperature}°F</p>
                </div>
              )}
              {data.last_vitals.spo2 && (
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-xs text-blue-600">SpO2</p>
                  <p className="text-lg font-bold text-blue-700">{data.last_vitals.spo2}%</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Medications */}
        {data.prescription?.medications && data.prescription.medications.length > 0 && (
          <div className="mb-6">
            <h4 className="text-sm font-medium text-gray-500 mb-3">Medications (Rx)</h4>
            <div className="space-y-3">
              {data.prescription.medications.map((med, i) => (
                <div key={i} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <h5 className="font-semibold text-gray-900">
                        {med.name} {med.strength && <span className="text-blue-600">{med.strength}</span>}
                      </h5>
                      {med.generic_name && (
                        <p className="text-sm text-gray-500">{med.generic_name}</p>
                      )}
                    </div>
                    <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded">
                      {med.form || 'tablet'}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    {med.dose && (
                      <div>
                        <span className="text-gray-500">Dose: </span>
                        <span className="font-medium">{med.dose}</span>
                      </div>
                    )}
                    {med.frequency && (
                      <div>
                        <span className="text-gray-500">Frequency: </span>
                        <span className="font-medium">{med.frequency}</span>
                      </div>
                    )}
                    {med.duration && (
                      <div>
                        <span className="text-gray-500">Duration: </span>
                        <span className="font-medium">{med.duration}</span>
                      </div>
                    )}
                    {med.instructions && (
                      <div className="col-span-2">
                        <span className="text-gray-500">Instructions: </span>
                        <span className="font-medium">{med.instructions}</span>
                      </div>
                    )}
                  </div>

                  {/* Schedule */}
                  {med.schedule && (
                    <div className="mt-2 flex gap-2">
                      {med.schedule.morning && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded">Morning</span>
                      )}
                      {med.schedule.afternoon && (
                        <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs rounded">Afternoon</span>
                      )}
                      {med.schedule.evening && (
                        <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded">Evening</span>
                      )}
                      {med.schedule.night && (
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-xs rounded">Night</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Additional Instructions */}
        {data.prescription?.instructions && (
          <div className="mb-6 p-4 bg-yellow-50 rounded-lg">
            <h4 className="text-sm font-medium text-yellow-800 mb-2">Additional Instructions</h4>
            <p className="text-yellow-700">{data.prescription.instructions}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 mt-6 pt-6 border-t">
          <button
            onClick={() => window.print()}
            className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Scan Next Patient
          </button>
        </div>
      </div>
    </div>
  );
}
