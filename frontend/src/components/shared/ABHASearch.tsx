'use client';

import React, { useState } from 'react';

interface Patient {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  uhid?: string;
  blood_type?: string;
}

interface ABHASearchProps {
  onPatientFound: (patient: Patient) => void;
  placeholder?: string;
}

export function ABHASearch({ onPatientFound, placeholder = "Search by ABHA ID or Phone..." }: ABHASearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Patient[]>([]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError('');
    setResults([]);

    try {
      // Fetch all patients and filter by ABHA ID (uhid) or phone
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients`
      );

      if (!response.ok) throw new Error('Failed to search');

      const patients = await response.json();
      const query = searchQuery.toLowerCase().trim();

      const filtered = patients.filter((p: Patient) =>
        p.uhid?.toLowerCase().includes(query) ||
        p.phone?.includes(query) ||
        p.name?.toLowerCase().includes(query)
      );

      setResults(filtered);

      if (filtered.length === 0) {
        setError('No patient found with this ABHA ID or phone number');
      }
    } catch (err) {
      setError('Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className="w-full">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={placeholder}
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
          />
        </div>
        <button
          onClick={handleSearch}
          disabled={loading || !searchQuery.trim()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}

      {results.length > 0 && (
        <div className="mt-3 border rounded-lg divide-y max-h-60 overflow-y-auto">
          {results.map((patient) => (
            <button
              key={patient.id}
              onClick={() => {
                onPatientFound(patient);
                setResults([]);
                setSearchQuery('');
              }}
              className="w-full p-3 text-left hover:bg-blue-50 transition-colors flex items-center gap-3"
            >
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-blue-600 font-semibold">{patient.name.charAt(0)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">{patient.name}</p>
                <p className="text-sm text-gray-500">
                  {patient.age} yrs, {patient.sex} | ABHA: {patient.uhid || 'N/A'}
                </p>
              </div>
              {patient.blood_type && (
                <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                  {patient.blood_type}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
