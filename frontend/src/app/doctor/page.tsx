'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/components/shared/UserContext';
import { Navbar } from '@/components/shared/Navbar';
import { PatientList } from '@/components/doctor/PatientList';
import { AppointmentsList } from '@/components/doctor/AppointmentsList';
import { AddPatientModal } from '@/components/doctor/AddPatientModal';
import { ABHASearch } from '@/components/shared/ABHASearch';

export default function DoctorDashboard() {
  const router = useRouter();
  const { user, isLoading } = useUser();
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handlePatientAdded = () => {
    setRefreshKey((k) => k + 1); // Refresh patient list
  };

  const handlePatientFound = (patient: any) => {
    router.push(`/doctor/patient/${patient.id}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar role="doctor" />

      <main className="container mx-auto px-4 py-8">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Welcome back, {user?.name || 'Doctor'}
          </h1>
          <p className="text-gray-600 mt-1">
            {user?.hospital || 'Hospital'} | {user?.specialization || 'General Medicine'}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <button
            onClick={() => setShowAddPatient(true)}
            className="flex items-center gap-3 p-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors text-left"
          >
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Add Patient</p>
              <p className="text-sm opacity-80">Register new</p>
            </div>
          </button>

          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-green-600">12</div>
            <div className="text-sm text-gray-500">Today's Patients</div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-purple-600">48</div>
            <div className="text-sm text-gray-500">This Week</div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-orange-600">2</div>
            <div className="text-sm text-gray-500">Pending</div>
          </div>
        </div>

        {/* ABHA ID Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Search Patient by ABHA ID
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            Enter ABHA ID, phone number, or name to find patient and view their complete medical records
          </p>
          <ABHASearch
            onPatientFound={handlePatientFound}
            placeholder="Enter ABHA ID, phone number, or name..."
          />
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Patient List - Takes 2 columns */}
          <div className="lg:col-span-2">
            <PatientList key={refreshKey} doctorId={user?.id} />
          </div>

          {/* Appointments - Takes 1 column */}
          <div>
            <AppointmentsList doctorId={user?.id} />
          </div>
        </div>
      </main>

      {/* Add Patient Modal */}
      <AddPatientModal
        isOpen={showAddPatient}
        onClose={() => setShowAddPatient(false)}
        onSuccess={handlePatientAdded}
        doctorId={user?.id || ''}
      />
    </div>
  );
}
