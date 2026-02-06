'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface Patient {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  blood_type?: string;
  uhid?: string;
  chronic_conditions: string[];
}

interface PatientListProps {
  doctorId?: string;
}

export function PatientList({ doctorId }: PatientListProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchPatients();
  }, [doctorId]);

  const fetchPatients = async () => {
    try {
      const url = doctorId
        ? `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients?doctor_id=${doctorId}`
        : `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients`;

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch patients');
      const data = await response.json();
      setPatients(data);
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(search.toLowerCase()) ||
    patient.phone.includes(search) ||
    patient.uhid?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-gray-200 rounded w-full" />
          <div className="h-20 bg-gray-200 rounded" />
          <div className="h-20 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="p-4 border-b">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Patients</h2>
          <span className="text-sm text-gray-500">{patients.length} total</span>
        </div>

        {/* Search */}
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by name, phone, or UHID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
          />
        </div>
      </div>

      {/* Patient List */}
      <div className="divide-y max-h-[500px] overflow-y-auto">
        {filteredPatients.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <p>No patients found</p>
          </div>
        ) : (
          filteredPatients.map((patient) => (
            <Link
              key={patient.id}
              href={`/doctor/patient/${patient.id}`}
              className="block p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-blue-600 font-semibold text-lg">
                    {patient.name.charAt(0)}
                  </span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-gray-900 truncate">{patient.name}</h3>
                    {patient.blood_type && (
                      <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                        {patient.blood_type}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">
                    {patient.age} yrs, {patient.sex} | {patient.phone}
                  </p>
                  {patient.chronic_conditions.length > 0 && (
                    <div className="flex gap-1 mt-1">
                      {patient.chronic_conditions.slice(0, 2).map((condition, i) => (
                        <span key={i} className="px-2 py-0.5 bg-yellow-50 text-yellow-700 text-xs rounded">
                          {condition}
                        </span>
                      ))}
                      {patient.chronic_conditions.length > 2 && (
                        <span className="text-xs text-gray-400">+{patient.chronic_conditions.length - 2} more</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Arrow */}
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
