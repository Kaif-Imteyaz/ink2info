'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Navbar } from '@/components/shared/Navbar';
import { useUser } from '@/components/shared/UserContext';
import { Mail, ArrowLeft } from 'lucide-react';

const WEB_API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

// Dynamically import PrescriptionEditor with no SSR
const PrescriptionEditor = dynamic(
  () => import('@/components/prescription/PrescriptionEditor').then(mod => mod.PrescriptionEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-[600px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }
);

interface Patient {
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

export default function PrescriptionPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useUser();
  const patientId = params.id as string;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showEmailSuccess, setShowEmailSuccess] = useState(false);

  useEffect(() => {
    if (patientId) {
      fetchPatient();
    }
  }, [patientId]);

  const fetchPatient = async () => {
    try {
      const response = await fetch(`${WEB_API_URL}/api/patients/${patientId}`);
      if (response.ok) {
        const data = await response.json();
        setPatient(data);
      }
    } catch (error) {
      console.error('Error fetching patient:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePrescription = async (data: {
    ehrData: any;
    frontImage: string;
    backImage?: string
  }) => {
    if (!patient || !user) return;

    setSaving(true);
    try {
      const response = await fetch(`${WEB_API_URL}/api/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patient.id,
          doctor_id: user.id,
          ehr_data: data.ehrData,
          front_image: data.frontImage,
          back_image: data.backImage,
        })
      });

      if (response.ok) {
        alert('Prescription saved successfully!');
        router.push(`/doctor/patient/${patientId}`);
      } else {
        throw new Error('Failed to save prescription');
      }
    } catch (error) {
      console.error('Error saving prescription:', error);
      alert('Failed to save prescription. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleEmailPrescription = async (
    email: string,
    data: { ehrData: any; frontImage: string; backImage?: string }
  ) => {
    if (!patient || !user) return;

    try {
      // In production, this would send to backend email service
      console.log('Sending prescription to:', email, data);

      // Simulate email send
      await new Promise(resolve => setTimeout(resolve, 1000));

      setShowEmailSuccess(true);
      setTimeout(() => setShowEmailSuccess(false), 3000);
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email. Please try again.');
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
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Patient Not Found</h1>
          <Link href="/doctor" className="text-blue-600 hover:underline">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Navbar role="doctor" />

      {/* Compact Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="container mx-auto px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* <Link
                href={`/doctor/patient/${patientId}`}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </Link> */}
              {/* <div>
                <h1 className="font-semibold text-gray-900">
                  New Prescription - {patient.name}
                </h1>
                <p className="text-xs text-gray-500">
                  {patient.age} yrs, {patient.sex} | UHID: {patient.uhid || 'N/A'}
                  {patient.blood_type && ` | Blood: ${patient.blood_type}`}
                </p>
              </div> */}
            </div>

            <div className="flex items-center gap-3">
              {saving && (
                <div className="flex items-center gap-2 text-blue-600">
                  <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-blue-600"></div>
                  <span className="text-sm">Saving...</span>
                </div>
              )}

              {showEmailSuccess && (
                <div className="flex items-center gap-2 text-green-600 bg-green-50 px-3 py-1.5 rounded-lg">
                  <Mail className="w-4 h-4" />
                  <span className="text-sm">Email sent!</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Prescription Editor */}
      <div className="flex-1">
        <PrescriptionEditor
          patient={patient}
          doctor={user ? {
            id: user.id,
            name: user.name,
            registration_number: user.registration_number,
            hospital: user.hospital,
            specialization: user.specialization,
          } : undefined}
          onSave={handleSavePrescription}
          onEmail={handleEmailPrescription}
        />
      </div>
    </div>
  );
}
