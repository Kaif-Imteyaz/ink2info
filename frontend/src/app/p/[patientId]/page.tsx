'use client';

/**
 * Patient QR Access Page
 *
 * This page is opened when someone scans a patient's universal QR code.
 * URL format: /p/{patientId} or /p/{patientId}?role={doctor|chemist|paramedic}
 *
 * If no role is specified, it shows a role selection modal first.
 * After role selection, shows role-appropriate patient data.
 */

import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Navbar } from '@/components/shared/Navbar';
import Link from 'next/link';
import {
  User,
  Shield,
  Stethoscope,
  Pill,
  Ambulance,
  AlertTriangle,
  Phone,
  FileText,
  Heart,
  ArrowLeft,
  Activity,
  FlaskConical,
  QrCode,
} from 'lucide-react';

const WEB_API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

type Role = 'doctor' | 'chemist' | 'paramedic';

interface PatientData {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone?: string;
  blood_type?: string;
  address?: string;
  allergens?: { substance: string; reaction: string; severity: string }[];
  current_medications?: string[];
  chronic_conditions?: string[];
  emergency_contacts?: { name: string; phone: string; relationship: string }[];
}

interface PrescriptionData {
  id: string;
  created_at: string;
  ehr_data: {
    chief_complaint?: string;
    vitals?: Record<string, string>;
    rx?: { medications: any[] };
    signature?: { doctor_name: string };
  };
}

const ROLE_CONFIG = {
  doctor: {
    label: 'Doctor Access',
    icon: Stethoscope,
    color: 'green',
    bg: 'bg-green-50',
    border: 'border-green-500',
    text: 'text-green-700',
  },
  chemist: {
    label: 'Pharmacist Access',
    icon: Pill,
    color: 'purple',
    bg: 'bg-purple-50',
    border: 'border-purple-500',
    text: 'text-purple-700',
  },
  paramedic: {
    label: 'Emergency Access',
    icon: Ambulance,
    color: 'red',
    bg: 'bg-red-50',
    border: 'border-red-500',
    text: 'text-red-700',
  },
};

export default function PatientQRPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const patientId = params.patientId as string;
  const urlRole = searchParams.get('role') as Role | null;

  const [selectedRole, setSelectedRole] = useState<Role | null>(urlRole);
  const [patient, setPatient] = useState<PatientData | null>(null);
  const [prescriptions, setPrescriptions] = useState<PrescriptionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [showPinModal, setShowPinModal] = useState(true);
  const [showRoleModal, setShowRoleModal] = useState(!urlRole); // Show if no role in URL
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const roleConfig = selectedRole ? ROLE_CONFIG[selectedRole] : null;

  // Handle role selection
  const handleRoleSelect = (role: Role) => {
    setSelectedRole(role);
    setShowRoleModal(false);
    // Update URL with selected role (without page refresh)
    router.replace(`/p/${patientId}?role=${role}`, { scroll: false });
  };

  // Verify PIN (demo: 1234)
  const handlePinSubmit = () => {
    if (pin === '1234') {
      setShowPinModal(false);
      fetchPatientData();
    } else {
      setPinError('Invalid PIN. Demo PIN is: 1234');
    }
  };

  const fetchPatientData = async () => {
    try {
      const [patientRes, prescriptionsRes] = await Promise.all([
        fetch(`${WEB_API_URL}/api/patients/${patientId}`),
        fetch(`${WEB_API_URL}/api/prescriptions/patient/${patientId}`),
      ]);

      if (patientRes.ok) {
        setPatient(await patientRes.json());
      } else {
        setError('Patient not found');
      }

      if (prescriptionsRes.ok) {
        setPrescriptions(await prescriptionsRes.json());
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to load patient data');
    } finally {
      setLoading(false);
    }
  };

  // Role Selection Modal - shown when no role in URL
  if (showRoleModal || !selectedRole) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <QrCode className="w-10 h-10 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Patient Records Access</h1>
            <p className="text-gray-500 mt-2">Select your role to view appropriate information</p>
          </div>

          {/* Role Selection Buttons */}
          <div className="space-y-3">
            {/* Doctor */}
            <button
              onClick={() => handleRoleSelect('doctor')}
              className="w-full p-4 rounded-xl border-2 border-green-200 bg-green-50 hover:bg-green-100 hover:border-green-400 transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <Stethoscope className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-gray-900">Doctor</h3>
                <p className="text-sm text-gray-500">Full medical history, vitals, lab reports</p>
              </div>
            </button>

            {/* Pharmacist/Chemist */}
            <button
              onClick={() => handleRoleSelect('chemist')}
              className="w-full p-4 rounded-xl border-2 border-purple-200 bg-purple-50 hover:bg-purple-100 hover:border-purple-400 transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <Pill className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-gray-900">Pharmacist</h3>
                <p className="text-sm text-gray-500">Prescription details, dosage, allergies</p>
              </div>
            </button>

            {/* Paramedic/Emergency */}
            <button
              onClick={() => handleRoleSelect('paramedic')}
              className="w-full p-4 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 hover:border-red-400 transition-all flex items-center gap-4 group"
            >
              <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <Ambulance className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-gray-900">Paramedic / Emergency</h3>
                <p className="text-sm text-gray-500">Critical allergies, conditions, emergency contacts</p>
              </div>
            </button>
          </div>

          {/* Security Notice */}
          <div className="mt-6 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-xs text-yellow-700 text-center">
              <Shield className="w-3 h-3 inline mr-1" />
              You will need to enter a PIN to verify your access
            </p>
          </div>

          {/* Back Link */}
          <div className="mt-6 text-center">
            <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
              Cancel and return to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!roleConfig) {
    return null; // Should not happen, but safety check
  }

  // PIN verification modal
  if (showPinModal) {
    const Icon = roleConfig.icon;
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full">
          <div className="text-center mb-6">
            <div className={`w-20 h-20 ${roleConfig.bg} rounded-full flex items-center justify-center mx-auto mb-4`}>
              <Icon className={`w-10 h-10 ${roleConfig.text}`} />
            </div>
            <h1 className="text-xl font-bold text-gray-900">{roleConfig.label}</h1>
            <p className="text-sm text-gray-500 mt-1">Enter your PIN to access patient records</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PIN Code</label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()}
                placeholder="Enter 4-digit PIN"
                maxLength={4}
                className="w-full px-4 py-3 text-center text-2xl tracking-widest border rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>

            {pinError && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{pinError}</p>
            )}

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
              <p className="text-xs text-yellow-700">
                <strong>Demo:</strong> Use PIN "1234" to access
              </p>
            </div>

            <button
              onClick={handlePinSubmit}
              className={`w-full py-3 rounded-lg font-medium text-white transition-colors ${
                roleConfig.color === 'green' ? 'bg-green-600 hover:bg-green-700' :
                roleConfig.color === 'purple' ? 'bg-purple-600 hover:bg-purple-700' :
                'bg-red-600 hover:bg-red-700'
              }`}
            >
              Access Records
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">Error</h1>
          <p className="text-gray-600 mb-6">{error || 'Patient not found'}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Go to Home
          </Link>
        </div>
      </div>
    );
  }

  const latestRx = prescriptions[0];
  const Icon = roleConfig.icon;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className={`${roleConfig.bg} border-b ${roleConfig.border}`}>
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 bg-white rounded-full flex items-center justify-center ${roleConfig.text}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h1 className={`font-semibold ${roleConfig.text}`}>{roleConfig.label}</h1>
              <p className="text-xs text-gray-600">Secure patient record access</p>
            </div>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-6 max-w-2xl">
        {/* Patient Header */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-2xl font-bold text-blue-600">{patient.name.charAt(0)}</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{patient.name}</h2>
              <p className="text-gray-600">
                {patient.age} years, {patient.sex}
                {patient.blood_type && ` | Blood: ${patient.blood_type}`}
              </p>
            </div>
          </div>
        </div>

        {/* Role-specific content */}
        {selectedRole === 'doctor' && (
          <DoctorView patient={patient} prescriptions={prescriptions} />
        )}

        {selectedRole === 'chemist' && (
          <ChemistView patient={patient} prescription={latestRx} />
        )}

        {selectedRole === 'paramedic' && (
          <ParamedicView patient={patient} />
        )}
      </main>
    </div>
  );
}

// Doctor View - Full access
function DoctorView({ patient, prescriptions }: { patient: PatientData; prescriptions: PrescriptionData[] }) {
  const latestRx = prescriptions[0];

  return (
    <div className="space-y-4">
      {/* Last Vitals */}
      {latestRx?.ehr_data?.vitals && Object.keys(latestRx.ehr_data.vitals).length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Activity className="w-5 h-5 text-green-500" />
            Last Vitals
            <span className="text-xs text-gray-400 font-normal ml-auto">
              {new Date(latestRx.created_at).toLocaleDateString()}
            </span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(latestRx.ehr_data.vitals).map(([key, value]) => (
              <div key={key} className="bg-green-50 p-3 rounded-lg text-center">
                <span className="text-xs text-gray-500 capitalize block">{key.replace('_', ' ')}</span>
                <p className="font-semibold text-gray-900 text-lg">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Medical History */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-500" />
          Medical History
        </h3>
        {prescriptions.length > 0 ? (
          <div className="space-y-3">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="p-3 bg-gray-50 rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-gray-900">
                      {rx.ehr_data?.chief_complaint || 'Consultation'}
                    </p>
                    {rx.ehr_data?.signature?.doctor_name && (
                      <p className="text-sm text-gray-500">Dr. {rx.ehr_data.signature.doctor_name}</p>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">
                    {new Date(rx.created_at).toLocaleDateString()}
                  </span>
                </div>
                {/* Show medications for this visit */}
                {rx.ehr_data?.rx?.medications && rx.ehr_data.rx.medications.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {rx.ehr_data.rx.medications.slice(0, 3).map((med: any, i: number) => (
                      <span key={i} className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                        {med.name}
                      </span>
                    ))}
                    {rx.ehr_data.rx.medications.length > 3 && (
                      <span className="text-xs text-gray-400">+{rx.ehr_data.rx.medications.length - 3} more</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No medical history</p>
        )}
      </div>

      {/* Lab Reports Placeholder */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-indigo-500" />
          Lab Reports
        </h3>
        <p className="text-gray-500 text-sm">No lab reports available</p>
        {/* TODO: Integrate with lab results when available */}
      </div>

      {/* Allergies */}
      <AllergiesSection allergens={patient.allergens} />

      {/* Current Medications */}
      <MedicationsSection medications={patient.current_medications} />

      {/* Chronic Conditions */}
      {patient.chronic_conditions && patient.chronic_conditions.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Heart className="w-5 h-5 text-purple-500" />
            Chronic Conditions
          </h3>
          <div className="flex flex-wrap gap-2">
            {patient.chronic_conditions.map((condition, i) => (
              <span key={i} className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                {condition}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Chemist View - Prescription only with full dosage details
function ChemistView({ patient, prescription }: { patient: PatientData; prescription?: PrescriptionData }) {
  return (
    <div className="space-y-4">
      {/* Current Prescription */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Pill className="w-5 h-5 text-purple-500" />
          Current Prescription
          {prescription && (
            <span className="text-xs text-gray-400 font-normal ml-auto">
              {new Date(prescription.created_at).toLocaleDateString()}
            </span>
          )}
        </h3>
        {prescription?.ehr_data?.rx?.medications && prescription.ehr_data.rx.medications.length > 0 ? (
          <div className="space-y-4">
            {prescription.ehr_data.rx.medications.map((med: any, i: number) => (
              <div key={i} className="p-4 bg-purple-50 rounded-lg border border-purple-100">
                {/* Medicine Name & Strength */}
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-gray-900 text-lg">{med.name}</p>
                    {med.strength && (
                      <p className="text-sm text-purple-700 font-medium">{med.strength}</p>
                    )}
                  </div>
                  <span className="bg-purple-600 text-white text-xs px-2 py-1 rounded">
                    #{i + 1}
                  </span>
                </div>

                {/* Dosage Details Grid */}
                <div className="grid grid-cols-2 gap-3 mt-3">
                  {/* Dose/Quantity */}
                  {(med.dose || med.quantity) && (
                    <div className="bg-white p-2 rounded">
                      <span className="text-xs text-gray-500 block">Dose</span>
                      <p className="font-medium text-gray-900">{med.dose || med.quantity}</p>
                    </div>
                  )}

                  {/* Frequency */}
                  {(med.frequency?.label || med.frequency?.times_per_day) && (
                    <div className="bg-white p-2 rounded">
                      <span className="text-xs text-gray-500 block">Frequency</span>
                      <p className="font-medium text-gray-900">
                        {med.frequency.label || `${med.frequency.times_per_day}x daily`}
                      </p>
                    </div>
                  )}

                  {/* Duration */}
                  {(med.duration?.raw_text || med.duration?.days) && (
                    <div className="bg-white p-2 rounded">
                      <span className="text-xs text-gray-500 block">Duration</span>
                      <p className="font-medium text-gray-900">
                        {med.duration.raw_text || `${med.duration.days} days`}
                      </p>
                    </div>
                  )}

                  {/* Route */}
                  {med.route && (
                    <div className="bg-white p-2 rounded">
                      <span className="text-xs text-gray-500 block">Route</span>
                      <p className="font-medium text-gray-900">{med.route}</p>
                    </div>
                  )}
                </div>

                {/* Timing Instructions */}
                {med.timing && (
                  <div className="mt-3 p-2 bg-yellow-50 rounded border border-yellow-200">
                    <span className="text-xs text-yellow-700 font-medium">Timing: </span>
                    <span className="text-sm text-yellow-800">{med.timing}</span>
                  </div>
                )}

                {/* Special Instructions */}
                {med.instructions && (
                  <div className="mt-2 p-2 bg-blue-50 rounded border border-blue-200">
                    <span className="text-xs text-blue-700 font-medium">Instructions: </span>
                    <span className="text-sm text-blue-800">{med.instructions}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No active prescription</p>
        )}
      </div>

      {/* Prescribing Doctor */}
      {prescription?.ehr_data?.signature?.doctor_name && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-2">Prescribed By</h3>
          <p className="text-gray-600">Dr. {prescription.ehr_data.signature.doctor_name}</p>
          <p className="text-xs text-gray-500 mt-1">
            Date: {new Date(prescription.created_at).toLocaleDateString()}
          </p>
        </div>
      )}

      {/* Allergies Warning for Chemist */}
      {patient.allergens && patient.allergens.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <h4 className="font-medium text-red-700 mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Patient Allergies - Check Before Dispensing
          </h4>
          <div className="flex flex-wrap gap-2">
            {patient.allergens.map((a, i) => (
              <span key={i} className={`px-2 py-1 rounded text-sm ${
                a.severity === 'severe' ? 'bg-red-200 text-red-800' :
                a.severity === 'moderate' ? 'bg-orange-200 text-orange-800' : 'bg-yellow-200 text-yellow-800'
              }`}>
                {a.substance}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Paramedic View - Emergency info with chronic conditions
function ParamedicView({ patient }: { patient: PatientData }) {
  return (
    <div className="space-y-4">
      {/* CRITICAL: Allergies */}
      <div className="bg-red-50 border-2 border-red-300 rounded-xl p-6">
        <h3 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          ALLERGIES - CRITICAL
        </h3>
        {patient.allergens && patient.allergens.length > 0 ? (
          <div className="space-y-2">
            {patient.allergens.map((allergen, i) => (
              <div key={i} className={`p-3 rounded-lg ${
                allergen.severity === 'severe' ? 'bg-red-100' :
                allergen.severity === 'moderate' ? 'bg-orange-100' : 'bg-yellow-100'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900">{allergen.substance}</span>
                  <span className={`text-xs px-2 py-0.5 rounded uppercase font-bold ${
                    allergen.severity === 'severe' ? 'bg-red-500 text-white' :
                    allergen.severity === 'moderate' ? 'bg-orange-500 text-white' : 'bg-yellow-500 text-white'
                  }`}>
                    {allergen.severity}
                  </span>
                </div>
                <p className="text-sm text-gray-600">{allergen.reaction}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-green-600 font-medium">No known allergies</p>
        )}
      </div>

      {/* Chronic Conditions - Important for Emergency */}
      <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-6">
        <h3 className="font-semibold text-yellow-800 mb-3 flex items-center gap-2">
          <Heart className="w-5 h-5" />
          CHRONIC CONDITIONS
        </h3>
        {patient.chronic_conditions && patient.chronic_conditions.length > 0 ? (
          <div className="space-y-2">
            {patient.chronic_conditions.map((condition, i) => (
              <div key={i} className="p-3 bg-yellow-100 rounded-lg">
                <span className="font-semibold text-gray-900">{condition}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-600">No chronic conditions recorded</p>
        )}
      </div>

      {/* Emergency Contacts */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <Phone className="w-5 h-5 text-green-500" />
          Emergency Contacts
        </h3>
        {patient.emergency_contacts && patient.emergency_contacts.length > 0 ? (
          <div className="space-y-2">
            {patient.emergency_contacts.map((contact, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">{contact.name}</p>
                  <p className="text-xs text-gray-500">{contact.relationship}</p>
                </div>
                <a
                  href={`tel:${contact.phone}`}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                >
                  Call
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No emergency contacts</p>
        )}

        {patient.phone && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg flex items-center justify-between">
            <span className="text-gray-600">Patient Phone</span>
            <a href={`tel:${patient.phone}`} className="text-blue-600 font-medium hover:underline">
              {patient.phone}
            </a>
          </div>
        )}
      </div>

      {/* Current Medications */}
      <MedicationsSection medications={patient.current_medications} />

      {/* Address */}
      {patient.address && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-2">Address</h3>
          <p className="text-gray-600">{patient.address}</p>
        </div>
      )}
    </div>
  );
}

// Shared Components
function AllergiesSection({ allergens }: { allergens?: PatientData['allergens'] }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-red-500" />
        Allergies
      </h3>
      {allergens && allergens.length > 0 ? (
        <div className="space-y-2">
          {allergens.map((allergen, i) => (
            <div key={i} className="p-2 bg-red-50 rounded-lg text-sm flex items-center justify-between">
              <div>
                <span className="font-medium text-gray-900">{allergen.substance}</span>
                <span className="text-gray-600"> - {allergen.reaction}</span>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded ${
                allergen.severity === 'severe' ? 'bg-red-500 text-white' :
                allergen.severity === 'moderate' ? 'bg-orange-500 text-white' : 'bg-yellow-500 text-white'
              }`}>
                {allergen.severity}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-green-600">No known allergies</p>
      )}
    </div>
  );
}

function MedicationsSection({ medications }: { medications?: string[] }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
        <Pill className="w-5 h-5 text-blue-500" />
        Current Medications
      </h3>
      {medications && medications.length > 0 ? (
        <ul className="space-y-1">
          {medications.map((med, i) => (
            <li key={i} className="flex items-center gap-2 p-2 bg-blue-50 rounded text-sm text-gray-700">
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
              {med}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-gray-500">No current medications</p>
      )}
    </div>
  );
}
