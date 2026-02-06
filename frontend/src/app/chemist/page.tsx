'use client';

import React, { useState } from 'react';
import { useUser } from '@/components/shared/UserContext';
import { Navbar } from '@/components/shared/Navbar';
import { QRScanner } from '@/components/chemist/QRScanner';
import { PrescriptionView } from '@/components/chemist/PrescriptionView';
import { ABHASearch } from '@/components/shared/ABHASearch';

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

export default function ChemistDashboard() {
  const { user, isLoading } = useUser();
  const [scannedData, setScannedData] = useState<QRAccessData | null>(null);
  const [error, setError] = useState<string>('');
  const [validating, setValidating] = useState(false);

  const handlePatientFound = async (patient: any) => {
    setValidating(true);
    setError('');

    try {
      // Get latest prescription for this patient
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/prescriptions/patient/${patient.id}/latest`
      );

      if (response.ok) {
        const prescription = await response.json();
        setScannedData({
          success: true,
          access_level: 'chemist',
          patient_name: patient.name,
          gender: patient.sex,
          prescription: prescription.ehr_data?.rx,
          doctor_name: prescription.ehr_data?.signature?.doctor_name,
          last_vitals: prescription.ehr_data?.vitals
        });
      } else {
        setScannedData({
          success: true,
          access_level: 'chemist',
          patient_name: patient.name,
          gender: patient.sex,
          prescription: undefined,
          doctor_name: undefined,
          last_vitals: undefined
        });
      }
    } catch (err) {
      console.error('Error fetching prescription:', err);
      setError('Failed to fetch prescription');
    } finally {
      setValidating(false);
    }
  };

  const handleScan = async (qrData: string) => {
    setValidating(true);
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
        setScannedData(data);
      } else {
        const errorData = await response.json();
        setError(errorData.detail || 'Invalid QR code');
        setScannedData({ success: false, access_level: '', patient_name: '' });
      }
    } catch (err) {
      console.error('Error validating QR:', err);
      setError('Failed to validate QR code. Please try again.');
      setScannedData({ success: false, access_level: '', patient_name: '' });
    } finally {
      setValidating(false);
    }
  };

  const handleClose = () => {
    setScannedData(null);
    setError('');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar role="chemist" />

      <main className="container mx-auto px-4 py-8">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Welcome, {user?.name || 'Pharmacist'}
          </h1>
          <p className="text-gray-600 mt-1">
            {user?.pharmacy_name || 'Pharmacy'} | License: {user?.license_number || 'N/A'}
          </p>
        </div>

      
        {/* ABHA Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Search by ABHA ID</h2>
          <p className="text-sm text-gray-500 mb-4">
            Enter patient's ABHA ID or phone number to view their prescription
          </p>
          <ABHASearch
            onPatientFound={handlePatientFound}
            placeholder="Enter ABHA ID or phone number..."
          />
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Scanner Section */}
          <div>
            {validating ? (
              <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-4"></div>
                <p className="text-purple-600 font-medium">Loading Prescription...</p>
              </div>
            ) : !scannedData ? (
              <QRScanner onScan={handleScan} />
            ) : (
              <PrescriptionView data={scannedData} onClose={handleClose} />
            )}

            {error && !scannedData && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700">{error}</p>
              </div>
            )}
          </div>

          {/* Instructions & Info */}
          <div className="space-y-6">
            {/* How It Works */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">How It Works</h2>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-purple-600 font-bold">1</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">Patient Shows QR Code</h3>
                    <p className="text-sm text-gray-500">Patient opens their Ink2Info app and shows pharmacy QR code</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-purple-600 font-bold">2</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">Scan & Verify</h3>
                    <p className="text-sm text-gray-500">Scan the QR code to view prescription details and doctor info</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-purple-600 font-bold">3</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">Dispense Medications</h3>
                    <p className="text-sm text-gray-500">Verify and dispense the prescribed medications</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Access Level Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Access Level: Chemist</h2>
              <p className="text-sm text-gray-600 mb-4">
                With chemist-level QR codes, you can view:
              </p>
              <ul className="space-y-2">
                <li className="flex items-center gap-2 text-sm text-gray-600">
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Patient Name & Gender
                </li>
                <li className="flex items-center gap-2 text-sm text-gray-600">
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Prescription Details (Rx)
                </li>
                <li className="flex items-center gap-2 text-sm text-gray-600">
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Doctor Name
                </li>
                <li className="flex items-center gap-2 text-sm text-gray-600">
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Last Vitals
                </li>
                <li className="flex items-center gap-2 text-sm text-gray-400">
                  <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  Medical History (Not Available)
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
