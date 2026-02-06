'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Navbar } from '@/components/shared/Navbar';

interface Patient {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  address?: string;
  blood_type?: string;
  uhid?: string;
  dob?: string;
  emergency_contacts: { name: string; relationship: string; phone: string }[];
  allergens: { substance: string; reaction: string; severity: string }[];
  current_medications: string[];
  chronic_conditions: string[];
  past_surgeries: string[];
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

export default function PatientView() {
  const params = useParams();
  const patientId = params.id as string;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'prescriptions'>('overview');

  useEffect(() => {
    if (patientId) {
      fetchPatientData();
    }
  }, [patientId]);

  const fetchPatientData = async () => {
    try {
      const [patientRes, prescriptionsRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients/${patientId}`),
        fetch(`${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/prescriptions/patient/${patientId}`)
      ]);

      if (patientRes.ok) {
        const patientData = await patientRes.json();
        setPatient(patientData);
      }

      if (prescriptionsRes.ok) {
        const prescriptionsData = await prescriptionsRes.json();
        setPrescriptions(prescriptionsData);
      }
    } catch (error) {
      console.error('Error fetching patient data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar role="doctor" />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar role="doctor" />
        <div className="container mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Patient not found</h1>
          <Link href="/doctor" className="text-blue-600 hover:underline mt-4 inline-block">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar role="doctor" />

      <main className="container mx-auto px-4 py-8">
        {/* Back Button */}
        <Link href="/doctor" className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Dashboard
        </Link>

        {/* Patient Header Card */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-blue-600">{patient.name.charAt(0)}</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{patient.name}</h1>
                <p className="text-gray-600">
                  {patient.age} years, {patient.sex} | {patient.blood_type || 'Blood type N/A'}
                </p>
                <p className="text-sm text-gray-500">UHID: {patient.uhid || 'N/A'}</p>
              </div>
            </div>

            <Link
              href={`/doctor/patient/${patientId}/prescription`}
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Prescription
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b">
          {(['overview', 'history', 'prescriptions'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Contact Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h2>
              <div className="space-y-3  text-gray-900">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <span>{patient.phone}</span>
                </div>
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>{patient.address || 'Address not provided'}</span>
                </div>
              </div>

              {/* Emergency Contacts */}
              {patient.emergency_contacts.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">Emergency Contacts</h3>
                  <div className="space-y-2">
                    {patient.emergency_contacts.map((contact, i) => (
                      <div key={i} className="flex justify-between items-center p-2 bg-red-50 rounded">
                        <div>
                          <p className="font-medium text-gray-900">{contact.name}</p>
                          <p className="text-sm text-gray-500">{contact.relationship}</p>
                        </div>
                        <a href={`tel:${contact.phone}`} className="text-red-600 font-medium">
                          {contact.phone}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Allergies & Medications */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Allergies & Current Medications</h2>

              {/* Allergies */}
              {patient.allergens.length > 0 ? (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-red-600 mb-2">Allergies</h3>
                  <div className="flex flex-wrap gap-2">
                    {patient.allergens.map((allergen, i) => (
                      <span
                        key={i}
                        className={`px-3 py-1 rounded-full text-sm ${
                          allergen.severity === 'severe'
                            ? 'bg-red-100 text-red-700'
                            : allergen.severity === 'moderate'
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}
                      >
                        {allergen.substance}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500 mb-4">No known allergies</p>
              )}

              {/* Current Medications */}
              <h3 className="text-sm font-medium text-gray-700 mb-2">Current Medications</h3>
              {patient.current_medications.length > 0 ? (
                <ul className="space-y-1">
                  {patient.current_medications.map((med, i) => (
                    <li key={i} className="text-sm text-gray-600 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                      {med}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No current medications</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Chronic Conditions */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Chronic Conditions</h2>
              {patient.chronic_conditions.length > 0 ? (
                <ul className="space-y-2">
                  {patient.chronic_conditions.map((condition, i) => (
                    <li key={i} className="flex items-center gap-2 text-gray-700">
                      <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      {condition}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500">No chronic conditions recorded</p>
              )}
            </div>

            {/* Past Surgeries */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Past Surgeries</h2>
              {patient.past_surgeries.length > 0 ? (
                <ul className="space-y-2">
                  {patient.past_surgeries.map((surgery, i) => (
                    <li key={i} className="flex items-center gap-2 text-gray-700">
                      <svg className="w-5 h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      {surgery}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500">No past surgeries recorded</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'prescriptions' && (
          <div className="space-y-4">
            {prescriptions.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-gray-500">No prescriptions found</p>
                <Link
                  href={`/doctor/patient/${patientId}/prescription`}
                  className="inline-block mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Create First Prescription
                </Link>
              </div>
            ) : (
              prescriptions.map((rx) => (
                <div key={rx.id} className="bg-white rounded-xl shadow-sm p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <p className="text-sm text-gray-500">
                        {new Date(rx.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </p>
                      <p className="font-medium text-gray-900">
                        {rx.ehr_data.chief_complaint || 'General Consultation'}
                      </p>
                    </div>
                    <span className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full">
                      Completed
                    </span>
                  </div>

                  {/* Vitals Summary */}
                  {rx.ehr_data.vitals && (
                    <div className="flex flex-wrap gap-4 mb-4 text-sm">
                      {rx.ehr_data.vitals.bp && (
                        <span className="text-gray-600">BP: {rx.ehr_data.vitals.bp}</span>
                      )}
                      {rx.ehr_data.vitals.pulse && (
                        <span className="text-gray-600">Pulse: {rx.ehr_data.vitals.pulse}</span>
                      )}
                      {rx.ehr_data.vitals.temperature && (
                        <span className="text-gray-600">Temp: {rx.ehr_data.vitals.temperature}</span>
                      )}
                    </div>
                  )}

                  {/* Medications */}
                  {rx.ehr_data.rx?.medications && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-2">Medications:</p>
                      <div className="flex flex-wrap gap-2">
                        {rx.ehr_data.rx.medications.map((med: any, i: number) => (
                          <span key={i} className="px-3 py-1 bg-blue-50 text-blue-700 text-sm rounded">
                            {med.name} {med.strength}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
