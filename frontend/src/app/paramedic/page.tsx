'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/shared/Navbar';
import { useUser } from '@/components/shared/UserContext';
import { ABHASearch } from '@/components/shared/ABHASearch';
import { QRScanner } from '@/components/chemist/QRScanner';

interface EmergencyData {
  success: boolean;
  access_level: string;
  patient_name: string;
  gender?: string;
  age?: string;
  phone?: string;
  address?: string;
  blood_type?: string;
  emergency_contacts?: { name: string; phone: string; relationship: string }[];
  current_medications?: string[];
  allergens?: { substance: string; reaction: string; severity: string }[];
}

export default function ParamedicDashboard() {
  const { user, isLoading } = useUser();
  const [emergencyData, setEmergencyData] = useState<EmergencyData | null>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleQRScan = async (qrData: string) => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/qr/validate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qr_data: qrData })
        }
      );

      if (response.ok) {
        const data = await response.json();
        setEmergencyData(data);
      } else {
        setError('Invalid or expired QR code');
        setEmergencyData({ success: false, access_level: '', patient_name: '' });
      }
    } catch (err) {
      console.error('Error validating QR:', err);
      setError('Failed to validate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handlePatientFound = async (patient: any) => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients/${patient.id}`
      );

      if (response.ok) {
        const patientData = await response.json();
        setEmergencyData({
          success: true,
          access_level: 'paramedic',
          patient_name: patientData.name,
          gender: patientData.sex,
          age: patientData.age,
          phone: patientData.phone,
          address: patientData.address,
          blood_type: patientData.blood_type,
          emergency_contacts: patientData.emergency_contacts,
          current_medications: patientData.current_medications,
          allergens: patientData.allergens
        });
      }
    } catch (err) {
      console.error('Error fetching patient:', err);
      setError('Failed to fetch patient data');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setEmergencyData(null);
    setError('');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar role="paramedic" />

      <main className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Emergency Medical Access
          </h1>
          <p className="text-gray-600 mt-1">
            Quick access to critical patient information for emergency response
          </p>
        </div>

        {/* Emergency Alert Banner */}
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6 rounded-r-lg">
          <div className="flex items-center">
            <svg className="w-6 h-6 text-red-500 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <p className="font-medium text-red-800">Emergency Access Mode</p>
              <p className="text-sm text-red-600">Showing critical medical information only</p>
            </div>
          </div>
        </div>

        {emergencyData && emergencyData.success ? (
          /* Emergency Data Display */
          <div className="space-y-6">
            {/* Patient Header */}
            <div className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-red-500">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                    <span className="text-2xl font-bold text-red-600">
                      {emergencyData.patient_name?.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">{emergencyData.patient_name}</h2>
                    <p className="text-gray-600">
                      {emergencyData.age} years, {emergencyData.gender}
                    </p>
                    {emergencyData.blood_type && (
                      <span className="inline-block mt-1 px-3 py-1 bg-red-100 text-red-700 font-bold rounded-full">
                        Blood Type: {emergencyData.blood_type}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  New Search
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Emergency Contacts */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-semibold text-red-600 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  Emergency Contacts
                </h3>
                {emergencyData.emergency_contacts && emergencyData.emergency_contacts.length > 0 ? (
                  <div className="space-y-3">
                    {emergencyData.emergency_contacts.map((contact, i) => (
                      <div key={i} className="p-4 bg-red-50 rounded-lg">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold text-gray-900">{contact.name}</p>
                            <p className="text-sm text-gray-600">{contact.relationship}</p>
                          </div>
                          <a
                            href={`tel:${contact.phone}`}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                          >
                            Call {contact.phone}
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No emergency contacts on file</p>
                )}

                {/* Patient's own phone */}
                {emergencyData.phone && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-600 mb-2">Patient's Phone</p>
                    <a
                      href={`tel:${emergencyData.phone}`}
                      className="text-lg font-medium text-blue-600 hover:underline"
                    >
                      {emergencyData.phone}
                    </a>
                  </div>
                )}
              </div>

              {/* Critical Medical Info */}
              <div className="space-y-6">
                {/* Allergies - CRITICAL */}
                <div className="bg-white rounded-xl shadow-sm p-6 border-2 border-red-200">
                  <h3 className="text-lg font-semibold text-red-600 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    ALLERGIES
                  </h3>
                  {emergencyData.allergens && emergencyData.allergens.length > 0 ? (
                    <div className="space-y-2">
                      {emergencyData.allergens.map((allergen, i) => (
                        <div
                          key={i}
                          className={`p-3 rounded-lg ${
                            allergen.severity === 'severe'
                              ? 'bg-red-100 border-2 border-red-300'
                              : allergen.severity === 'moderate'
                              ? 'bg-orange-100 border border-orange-300'
                              : 'bg-yellow-100 border border-yellow-300'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-gray-900">{allergen.substance}</span>
                            <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
                              allergen.severity === 'severe'
                                ? 'bg-red-600 text-white'
                                : allergen.severity === 'moderate'
                                ? 'bg-orange-500 text-white'
                                : 'bg-yellow-500 text-white'
                            }`}>
                              {allergen.severity}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">{allergen.reaction}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-green-600 font-medium">No known allergies</p>
                  )}
                </div>

                {/* Current Medications */}
                <div className="bg-white rounded-xl shadow-sm p-6">
                  <h3 className="text-lg font-semibold text-blue-600 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                    Current Medications
                  </h3>
                  {emergencyData.current_medications && emergencyData.current_medications.length > 0 ? (
                    <ul className="space-y-2">
                      {emergencyData.current_medications.map((med, i) => (
                        <li key={i} className="p-2 bg-blue-50 rounded-lg text-gray-700">
                          {med}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-500">No medications on file</p>
                  )}
                </div>
              </div>
            </div>

            {/* Address */}
            {emergencyData.address && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Address</h3>
                <p className="text-gray-600">{emergencyData.address}</p>
              </div>
            )}
          </div>
        ) : (
          /* Search & Scan */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* ABHA Search */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Search by ABHA ID</h2>
              <p className="text-sm text-gray-500 mb-4">
                Enter patient's ABHA ID or phone number for quick access
              </p>
              <ABHASearch
                onPatientFound={handlePatientFound}
                placeholder="Enter ABHA ID or phone number..."
              />
            </div>

            {/* QR Scanner */}
            <QRScanner onScan={handleQRScan} />
          </div>
        )}

        {loading && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 flex items-center gap-3">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-red-500"></div>
              <span>Loading emergency data...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700">{error}</p>
          </div>
        )}
      </main>
    </div>
  );
}
