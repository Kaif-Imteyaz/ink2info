'use client';

import { useState } from 'react';
import { HeroSection } from '@/components/landing/HeroSection';
import { UserTypeCard } from '@/components/landing/UserTypeCard';
import { UniversalQRScanner } from '@/components/shared/UniversalQRScanner';

// Icons for each role
const DoctorIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 14v4m-2-2h4" />
  </svg>
);

const PatientIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const ChemistIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
  </svg>
);

const ParamedicIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 11v4m-2-2h4" />
  </svg>
);

export default function LandingPage() {
  const [showQRScanner, setShowQRScanner] = useState(false);

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <HeroSection />

      {/* Universal QR Scanner Button */}
      <div className="container mx-auto px-6 -mt-8 relative z-10">
        <div className="max-w-md mx-auto">
          <button
            onClick={() => setShowQRScanner(true)}
            className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg hover:shadow-xl transition-all hover:scale-[1.02] font-medium"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
            Scan Patient QR Code
          </button>
          <p className="text-center text-sm text-gray-500 mt-2">
            Healthcare providers can scan to access patient records
          </p>
        </div>
      </div>

      {/* Universal QR Scanner Modal */}
      {showQRScanner && (
        <UniversalQRScanner onClose={() => setShowQRScanner(false)} />
      )}

      {/* Role Selection Section */}
      <section className="container mx-auto px-6 py-16 lg:py-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Choose Your Role
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Select how you want to use Ink2Info. Each role has tailored features designed for your needs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
          <UserTypeCard
            role="doctor"
            title="Doctor"
            description="Manage patients, write digital prescriptions, and access complete medical histories."
            features={[
              'Write prescriptions on canvas',
              'AI-powered text extraction',
              'Patient history management',
              'Add new patients'
            ]}
            icon={<DoctorIcon />}
            color="blue"
            userId="doc-001"
          />

          <UserTypeCard
            role="patient"
            title="Patient"
            description="Access your medical records, view prescriptions, and sync with external health apps."
            features={[
              'View all medical records',
              'Generate secure QR codes',
              'Create Health ID with ABHA'
            ]}
            icon={<PatientIcon />}
            color="green"
            userId="pat-001"
          />

          <UserTypeCard
            role="chemist"
            title="Chemist"
            description="Scan patient QR codes to quickly access prescription details for dispensing."
            features={[
              'Scan patient QR codes',
              'Search by ABHA ID (if available)',
              'View prescription details',
              'View doctor information'
            ]}
            icon={<ChemistIcon />}
            color="purple"
            userId="chem-001"
          />

          <UserTypeCard
            role="paramedic"
            title="Paramedic"
            description="Quick access to critical patient information for emergency medical response."
            features={[
              'Emergency patient lookup',
              'View allergies & medications',
              'Access emergency contacts',
              'Blood type & critical info'
            ]}
            icon={<ParamedicIcon />}
            color="red"
            userId="para-001"
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8">
        <div className="container mx-auto px-6 text-center">
          <p className="text-gray-400">
            Ink2Info: AI-Powered Medical Record Digitization
          </p>
          <p className="text-sm text-gray-500 mt-2">
             Prototype Application
          </p>
        </div>
      </footer>
    </main>
  );
}
