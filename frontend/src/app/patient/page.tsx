'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useUser } from '@/components/shared/UserContext';
import { Navbar } from '@/components/shared/Navbar';
import { UniversalQRCode } from '@/components/patient/UniversalQRCode';
import { ConnectedAccounts } from '@/components/patient/ConnectedAccounts';

interface PatientProfile {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  blood_type?: string;
  address?: string;
  uhid?: string;
  emergency_contacts: { name: string; relationship: string; phone: string }[];
  allergens: { substance: string; reaction: string; severity: string }[];
  current_medications: string[];
  chronic_conditions: string[];
}

interface Prescription {
  id: string;
  created_at: string;
  ehr_data: {
    chief_complaint?: string;
    vitals?: Record<string, string>;
    rx?: { medications: any[] };
    signature?: { doctor_name: string };
  };
}

// Web API for auth, CRUD, etc.
const API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

// Helper for fetch with timeout
const fetchWithTimeout = async (url: string, timeout = 5000): Promise<Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

export default function PatientDashboard() {
  const { user, isLoading: userLoading } = useUser();
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (user?.id) {
      fetchPatientData();
    } else if (!userLoading) {
      // No user logged in - stop loading
      setLoading(false);
    }
  }, [user, userLoading]);

  const fetchPatientData = async () => {
    setError('');
    try {
      // Try to get patient by user_id first
      const patientRes = await fetchWithTimeout(
        `${API_URL}/api/patients/user/${user?.id}`
      );

      if (patientRes.ok) {
        const patientData = await patientRes.json();
        setPatient(patientData);

        // Fetch prescriptions
        try {
          const rxRes = await fetchWithTimeout(
            `${API_URL}/api/prescriptions/patient/${patientData.id}`
          );
          if (rxRes.ok) {
            const rxData = await rxRes.json();
            setPrescriptions(rxData);
          }
        } catch {
          // Prescriptions fetch failed, continue without
        }
      } else {
        // Fallback: get first patient (demo mode)
        const allPatientsRes = await fetchWithTimeout(`${API_URL}/api/patients`);
        if (allPatientsRes.ok) {
          const patients = await allPatientsRes.json();
          if (patients.length > 0) {
            setPatient(patients[0]);
            try {
              const rxRes = await fetchWithTimeout(
                `${API_URL}/api/prescriptions/patient/${patients[0].id}`
              );
              if (rxRes.ok) {
                const rxData = await rxRes.json();
                setPrescriptions(rxData);
              }
            } catch {
              // Prescriptions fetch failed, continue without
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching patient data:', error);
      setError('Could not connect to server. Please ensure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  if (userLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar role="patient" />
        <div className="container mx-auto px-4 py-16 text-center">
          <div className="max-w-md mx-auto">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Connection Error</h1>
            <p className="text-gray-600 mb-8">{error}</p>
            <button
              onClick={() => { setLoading(true); setError(''); fetchPatientData(); }}
              className="inline-block px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar role="patient" />
        <div className="container mx-auto px-4 py-16 text-center">
          <div className="max-w-md mx-auto">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Welcome to Ink2Info</h1>
            <p className="text-gray-600 mb-8">
              Create your Health ID with ABHA to access your medical records, share with doctors, and connect with healthcare providers.
            </p>
            <Link
              href="/patient/register"
              className="inline-block px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
            >
              Create Health ID
            </Link>
            <p className="mt-4 text-sm text-gray-500">
              Already have an ABHA ID? Your records will be linked automatically.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar role="patient" />

      <main className="container mx-auto px-4 py-8">
        {/* Patient Header with QR Code */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            {/* Left: Patient Info */}
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <span className="text-3xl font-bold text-green-600">
                  {patient?.name?.charAt(0) || 'P'}
                </span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{patient?.name || 'Patient'}</h1>
                <p className="text-gray-600">
                  {patient?.age} years, {patient?.sex} | Blood Type: {patient?.blood_type || 'N/A'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full font-medium">
                    ABHA ID: {patient?.uhid || 'Not assigned'}
                  </span>
                  <span className="text-sm text-gray-500">|</span>
                  <span className="text-sm text-gray-500">{patient?.phone}</span>
                </div>
              </div>
            </div>

            {/* Right: Compact QR Code with hover info */}
            {patient && (
              <UniversalQRCode
                patientId={patient.id}
                patientName={patient.name}
                compact={true}
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Medical Summary */}
          <div className="space-y-6">
            {/* Allergies */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Allergies</h2>
              {patient?.allergens && patient.allergens.length > 0 ? (
                <div className="space-y-2">
                  {patient.allergens.map((allergen, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-lg ${
                        allergen.severity === 'severe'
                          ? 'bg-red-50 border border-red-200'
                          : allergen.severity === 'moderate'
                          ? 'bg-orange-50 border border-orange-200'
                          : 'bg-yellow-50 border border-yellow-200'
                      }`}
                    >
                      <div className="font-medium text-gray-900">{allergen.substance}</div>
                      <div className="text-sm text-gray-600">{allergen.reaction}</div>
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        allergen.severity === 'severe'
                          ? 'bg-red-100 text-red-700'
                          : allergen.severity === 'moderate'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {allergen.severity}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">No known allergies</p>
              )}
            </div>

            {/* Current Medications */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Current Medications</h2>
              {patient?.current_medications && patient.current_medications.length > 0 ? (
                <ul className="space-y-2">
                  {patient.current_medications.map((med, i) => (
                    <li key={i} className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg">
                      <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                      </svg>
                      <span className="text-gray-700">{med}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500">No current medications</p>
              )}
            </div>

            {/* Chronic Conditions */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Chronic Conditions</h2>
              {patient?.chronic_conditions && patient.chronic_conditions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {patient.chronic_conditions.map((condition, i) => (
                    <span key={i} className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm">
                      {condition}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">No chronic conditions recorded</p>
              )}
            </div>
          </div>

          {/* Connected Accounts & Prescriptions */}
          <div className="space-y-6">
            {/* Connected Accounts */}
            {patient && <ConnectedAccounts patientId={patient.id} />}

            {/* Recent Prescriptions */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Prescriptions</h2>
              {prescriptions.length > 0 ? (
                <div className="space-y-3">
                  {prescriptions.slice(0, 3).map((rx) => (
                    <div key={rx.id} className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-gray-900">
                            {rx.ehr_data.chief_complaint || 'General Consultation'}
                          </p>
                          <p className="text-sm text-gray-500">
                            Dr. {rx.ehr_data.signature?.doctor_name || 'Unknown'}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400">
                          {new Date(rx.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {rx.ehr_data.rx?.medications && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {rx.ehr_data.rx.medications.slice(0, 3).map((med: any, i: number) => (
                            <span key={i} className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">
                              {med.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">No prescriptions yet</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
