'use client';

/**
 * QRScanner - Scan patient QR and select role to view data
 *
 * When scanned:
 * 1. role selection popup (Doctor, Chemist, Paramedic)
 * 2. login/verification for each role
 * 3. Displays role-appropriate patient data
 */

import { useState, useEffect } from 'react';
import { QRScanner } from '../chemist/QRScanner';
import {
  User,
  Stethoscope,
  Pill,
  Ambulance,
  X,
  ArrowRight,
  Shield,
  Eye,
  FileText,
  AlertTriangle,
  Phone,
  QrCode
} from 'lucide-react';

const WEB_API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

interface PatientData {
  patient_name: string;
  gender?: string;
  age?: string;
  phone?: string;
  blood_type?: string;
  uhid?: string;
  // Doctor level - can be string array or prescription objects from backend
  medical_history?: (string | { id: string; created_at: string; ehr_data?: any })[];
  chronic_conditions?: string[];
  past_prescriptions?: any[];
  // Chemist level
  prescription?: {
    medications: any[];
    instructions?: string;
  };
  doctor_name?: string;
  last_vitals?: Record<string, string>;
  // Paramedic level
  allergens?: { substance: string; reaction: string; severity: string }[];
  current_medications?: string[];
  emergency_contacts?: { name: string; phone: string; relationship: string }[];
  address?: string;
}

interface UniversalQRScannerProps {
  onClose?: () => void;
}

type Role = 'doctor' | 'chemist' | 'paramedic';

const ROLES = [
  {
    id: 'doctor' as Role,
    label: 'Doctor',
    icon: Stethoscope,
    color: 'blue',
    description: 'Full medical history access',
    accessLevel: 'Full Access',
  },
  {
    id: 'chemist' as Role,
    label: 'Pharmacist',
    icon: Pill,
    color: 'purple',
    description: 'Prescription & medication access',
    accessLevel: 'Prescription Only',
  },
  {
    id: 'paramedic' as Role,
    label: 'Paramedic',
    icon: Ambulance,
    color: 'red',
    description: 'Emergency info & allergies',
    accessLevel: 'Emergency Info',
  },
];

// Demo credentials for each role
const DEMO_CREDENTIALS: Record<Role, { id: string; pin: string }> = {
  doctor: { id: 'doc-001', pin: '1234' },
  chemist: { id: 'chem-001', pin: '1234' },
  paramedic: { id: 'para-001', pin: '1234' },
};

export function UniversalQRScanner({ onClose }: UniversalQRScannerProps) {
  const [step, setStep] = useState<'scan' | 'role' | 'login' | 'data'>('scan');
  const [scannedQR, setScannedQR] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [loginId, setLoginId] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [patientData, setPatientData] = useState<PatientData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Handle QR scan
  const handleScan = (qrData: string) => {
    // Check if it's a URL-based QR (from UniversalQRCode component)
    if (qrData.startsWith('http://') || qrData.startsWith('https://')) {
      // Extract patient ID from URL like http://localhost:3000/p/patient-001
      const urlMatch = qrData.match(/\/p\/([^?\/]+)/);
      if (urlMatch) {
        const patientId = urlMatch[1];
        setScannedQR(patientId); // Store just the patient ID
        setStep('role');
        return;
      }
    }
    // Handle ink2info:// protocol QR codes
    setScannedQR(qrData);
    setStep('role');
  };

  // Handle role selection
  const handleRoleSelect = (role: Role) => {
    setSelectedRole(role);
    // Pre-fill demo credentials
    setLoginId(DEMO_CREDENTIALS[role].id);
    setLoginPin('');
    setStep('login');
  };

  // Handle login
  const handleLogin = async () => {
    if (!selectedRole) return;

    setLoading(true);
    setLoginError('');

    try {
      // Simple demo validation
      const demoCreds = DEMO_CREDENTIALS[selectedRole];
      if (loginPin !== demoCreds.pin) {
        setLoginError('Invalid PIN. Demo PIN is: 1234');
        setLoading(false);
        return;
      }

      // Check if scannedQR is a patient ID (from URL-based QR) or ink2info protocol
      const isPatientId = !scannedQR.startsWith('ink2info://');

      if (isPatientId) {
        // Fetch patient data directly using patient ID
        const [patientRes, rxRes] = await Promise.all([
          fetch(`${WEB_API_URL}/api/patients/${scannedQR}`),
          fetch(`${WEB_API_URL}/api/prescriptions/patient/${scannedQR}`)
        ]);

        if (!patientRes.ok) {
          setError('Patient not found');
          setLoading(false);
          return;
        }

        const patient = await patientRes.json();
        const prescriptions = rxRes.ok ? await rxRes.json() : [];
        const latestRx = prescriptions[0];

        // Build patient data based on role
        const data: PatientData = {
          patient_name: patient.name,
          gender: patient.sex,
          age: patient.age,
          phone: patient.phone,
          blood_type: patient.blood_type,
          uhid: patient.uhid,
          address: patient.address,
          allergens: patient.allergens,
          current_medications: patient.current_medications,
          chronic_conditions: patient.chronic_conditions,
          emergency_contacts: patient.emergency_contacts,
        };

        // Add role-specific data
        if (selectedRole === 'doctor') {
          data.medical_history = prescriptions;
        } else if (selectedRole === 'chemist' && latestRx) {
          data.prescription = latestRx.ehr_data?.rx;
          data.doctor_name = latestRx.ehr_data?.signature?.doctor_name;
          data.last_vitals = latestRx.ehr_data?.vitals;
        }

        setPatientData(data);
        setStep('data');
      } else {
        // Use QR validation endpoint for ink2info:// protocol
        const response = await fetch(`${WEB_API_URL}/api/qr/validate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            qr_data: scannedQR,
            access_level: selectedRole,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          setPatientData(data);
          setStep('data');
        } else {
          setError('Failed to access patient data');
        }
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Reset scanner
  const handleReset = () => {
    setStep('scan');
    setScannedQR('');
    setSelectedRole(null);
    setLoginId('');
    setLoginPin('');
    setLoginError('');
    setPatientData(null);
    setError('');
  };

  // Get role config
  const roleConfig = selectedRole ? ROLES.find((r) => r.id === selectedRole) : null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <QrCode className="w-6 h-6" />
            <div>
              <h2 className="font-semibold">Patient QR Access</h2>
              <p className="text-xs text-blue-100">Secure medical record access</p>
            </div>
          </div>
          <button
            onClick={onClose || handleReset}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="p-4 overflow-y-auto flex-1">
          {/* Step 1: Scan QR */}
          {step === 'scan' && (
            <div>
              <QRScanner onScan={handleScan} />
            </div>
          )}

          {/* Step 2: Select Role */}
          {step === 'role' && (
            <div>
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Eye className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">QR Code Detected</h3>
                <p className="text-sm text-gray-500 mt-1">Select your role to continue</p>
              </div>

              <div className="space-y-3">
                {ROLES.map((role) => {
                  const Icon = role.icon;
                  const bgColor = role.color === 'blue' ? 'bg-blue-50 hover:bg-blue-100 border-blue-200' :
                                  role.color === 'purple' ? 'bg-purple-50 hover:bg-purple-100 border-purple-200' :
                                  'bg-red-50 hover:bg-red-100 border-red-200';
                  const textColor = role.color === 'blue' ? 'text-blue-600' :
                                    role.color === 'purple' ? 'text-purple-600' :
                                    'text-red-600';

                  return (
                    <button
                      key={role.id}
                      onClick={() => handleRoleSelect(role.id)}
                      className={`w-full p-4 rounded-xl border-2 ${bgColor} transition-all flex items-center gap-4`}
                    >
                      <div className={`w-12 h-12 rounded-full ${textColor} bg-white flex items-center justify-center shadow-sm`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-gray-900">{role.label}</p>
                        <p className="text-sm text-gray-500">{role.description}</p>
                      </div>
                      <div className={`text-xs px-2 py-1 rounded-full ${textColor} bg-white`}>
                        {role.accessLevel}
                      </div>
                      <ArrowRight className="w-5 h-5 text-gray-400" />
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleReset}
                className="w-full mt-4 py-2 text-gray-500 hover:text-gray-700"
              >
                Scan Different QR
              </button>
            </div>
          )}

          {/* Step 3: Login */}
          {step === 'login' && roleConfig && (
            <div>
              <div className="text-center mb-6">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 ${
                  roleConfig.color === 'blue' ? 'bg-blue-100' :
                  roleConfig.color === 'purple' ? 'bg-purple-100' : 'bg-red-100'
                }`}>
                  <roleConfig.icon className={`w-8 h-8 ${
                    roleConfig.color === 'blue' ? 'text-blue-600' :
                    roleConfig.color === 'purple' ? 'text-purple-600' : 'text-red-600'
                  }`} />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">{roleConfig.label} Login</h3>
                <p className="text-sm text-gray-500 mt-1">Verify your identity to access records</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {roleConfig.label} ID
                  </label>
                  <input
                    type="text"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                    placeholder={`Enter ${roleConfig.label.toLowerCase()} ID`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    PIN
                  </label>
                  <input
                    type="password"
                    value={loginPin}
                    onChange={(e) => setLoginPin(e.target.value)}
                    className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                    placeholder="Enter 4-digit PIN"
                    maxLength={4}
                  />
                </div>

                {loginError && (
                  <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{loginError}</p>
                )}

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                  <p className="text-xs text-yellow-700">
                    <strong>Demo:</strong> Use PIN "1234" to login
                  </p>
                </div>

                <button
                  onClick={handleLogin}
                  disabled={loading || !loginId || !loginPin}
                  className={`w-full py-3 rounded-lg font-medium transition-colors ${
                    roleConfig.color === 'blue' ? 'bg-blue-600 hover:bg-blue-700' :
                    roleConfig.color === 'purple' ? 'bg-purple-600 hover:bg-purple-700' :
                    'bg-red-600 hover:bg-red-700'
                  } text-white disabled:opacity-50`}
                >
                  {loading ? 'Verifying...' : 'Access Records'}
                </button>

                <button
                  onClick={() => setStep('role')}
                  className="w-full py-2 text-gray-500 hover:text-gray-700"
                >
                  Back to Role Selection
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Display Data */}
          {step === 'data' && patientData && roleConfig && (
            <div className="overflow-y-auto" style={{ maxHeight: 'calc(90vh - 120px)' }}>
              {/* Patient Header */}
              <div className={`p-4 rounded-xl mb-4 ${
                roleConfig.color === 'blue' ? 'bg-blue-50 border border-blue-200' :
                roleConfig.color === 'purple' ? 'bg-purple-50 border border-purple-200' :
                'bg-red-50 border border-red-200'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-sm">
                    <span className="text-2xl font-bold text-gray-700">
                      {patientData.patient_name?.charAt(0) || 'P'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{patientData.patient_name}</h3>
                    <p className="text-sm text-gray-600">
                      {patientData.age} yrs, {patientData.gender}
                      {patientData.blood_type && ` | Blood: ${patientData.blood_type}`}
                    </p>
                    {patientData.uhid && (
                      <p className="text-xs text-gray-500">UHID: {patientData.uhid}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Role-specific content */}
              {selectedRole === 'doctor' && (
                <DoctorView data={patientData} />
              )}

              {selectedRole === 'chemist' && (
                <ChemistView data={patientData} />
              )}

              {selectedRole === 'paramedic' && (
                <ParamedicView data={patientData} />
              )}

              <button
                onClick={handleReset}
                className="w-full mt-4 py-3 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium transition-colors"
              >
                Scan Another Patient
              </button>
            </div>
          )}

          {/* Error display */}
          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
              <button
                onClick={handleReset}
                className="mt-2 text-sm text-red-600 hover:underline"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Doctor View - Full access
function DoctorView({ data }: { data: PatientData }) {
  return (
    <div className="space-y-4">
      {/* Medical History */}
      <div className="bg-white border rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
          <FileText className="w-4 h-4 text-blue-500" />
          Medical History
        </h4>
        {data.medical_history && data.medical_history.length > 0 ? (
          <ul className="space-y-2 text-sm text-gray-600">
            {data.medical_history.map((item: any, i) => (
              <li key={i} className="p-2 bg-blue-50 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">
                    {typeof item === 'string' ? item : (item.ehr_data?.chief_complaint || 'Consultation')}
                  </span>
                  {typeof item === 'object' && item.created_at && (
                    <span className="text-xs text-gray-500">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {typeof item === 'object' && item.ehr_data?.rx?.medications && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {item.ehr_data.rx.medications.slice(0, 3).map((med: any, j: number) => (
                      <span key={j} className="text-xs bg-white px-1.5 py-0.5 rounded">
                        {med.name}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">No medical history recorded</p>
        )}
      </div>

      {/* Chronic Conditions */}
      <div className="bg-white border rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">Chronic Conditions</h4>
        {data.chronic_conditions && data.chronic_conditions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {data.chronic_conditions.map((condition, i) => (
              <span key={i} className="px-2 py-1 bg-yellow-100 text-yellow-700 text-sm rounded-full">
                {condition}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">None recorded</p>
        )}
      </div>

      {/* Allergies */}
      <AllergiesSection allergens={data.allergens} />

      {/* Current Medications */}
      <MedicationsSection medications={data.current_medications} />
    </div>
  );
}

// Chemist View - Prescription focused
function ChemistView({ data }: { data: PatientData }) {
  return (
    <div className="space-y-4">
      {/* Prescription */}
      <div className="bg-white border rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
          <Pill className="w-4 h-4 text-purple-500" />
          Current Prescription
        </h4>
        {data.prescription?.medications && data.prescription.medications.length > 0 ? (
          <div className="space-y-2">
            {data.prescription.medications.map((med: any, i: number) => (
              <div key={i} className="p-3 bg-purple-50 rounded-lg">
                <p className="font-medium text-gray-900">{med.name}</p>
                <p className="text-sm text-gray-600">
                  {med.strength} - {med.frequency?.label || med.dose}
                </p>
                {med.duration?.raw_text && (
                  <p className="text-xs text-gray-500">Duration: {med.duration.raw_text}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No active prescription</p>
        )}

        {data.prescription?.instructions && (
          <div className="mt-3 p-2 bg-yellow-50 rounded-lg">
            <p className="text-sm text-yellow-700">
              <strong>Instructions:</strong> {data.prescription.instructions}
            </p>
          </div>
        )}
      </div>

      {/* Prescribing Doctor */}
      {data.doctor_name && (
        <div className="bg-white border rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-1">Prescribed By</h4>
          <p className="text-sm text-gray-600">Dr. {data.doctor_name}</p>
        </div>
      )}

      {/* Last Vitals */}
      {data.last_vitals && Object.keys(data.last_vitals).length > 0 && (
        <div className="bg-white border rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-2">Last Recorded Vitals</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {Object.entries(data.last_vitals).map(([key, value]) => (
              <div key={key} className="bg-gray-50 p-2 rounded">
                <span className="text-gray-500 capitalize">{key.replace('_', ' ')}:</span>
                <span className="ml-1 font-medium text-gray-900">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Paramedic View - Emergency focused
function ParamedicView({ data }: { data: PatientData }) {
  return (
    <div className="space-y-4">
      {/* Critical: Allergies */}
      <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
        <h4 className="font-medium text-red-700 mb-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          ALLERGIES - CRITICAL
        </h4>
        {data.allergens && data.allergens.length > 0 ? (
          <div className="space-y-2">
            {data.allergens.map((allergen, i) => (
              <div
                key={i}
                className={`p-2 rounded ${
                  allergen.severity === 'severe' ? 'bg-red-100' :
                  allergen.severity === 'moderate' ? 'bg-orange-100' : 'bg-yellow-100'
                }`}
              >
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

      {/* Emergency Contacts */}
      <div className="bg-white border rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
          <Phone className="w-4 h-4 text-green-500" />
          Emergency Contacts
        </h4>
        {data.emergency_contacts && data.emergency_contacts.length > 0 ? (
          <div className="space-y-2">
            {data.emergency_contacts.map((contact, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-green-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">{contact.name}</p>
                  <p className="text-xs text-gray-500">{contact.relationship}</p>
                </div>
                <a
                  href={`tel:${contact.phone}`}
                  className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                >
                  Call {contact.phone}
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No emergency contacts on file</p>
        )}

        {/* Patient's phone */}
        {data.phone && (
          <div className="mt-3 p-2 bg-gray-50 rounded-lg flex items-center justify-between">
            <span className="text-sm text-gray-600">Patient's Phone</span>
            <a
              href={`tel:${data.phone}`}
              className="text-blue-600 hover:underline font-medium"
            >
              {data.phone}
            </a>
          </div>
        )}
      </div>

      {/* Current Medications */}
      <MedicationsSection medications={data.current_medications} />

      {/* Address */}
      {data.address && (
        <div className="bg-white border rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-1">Address</h4>
          <p className="text-sm text-gray-600">{data.address}</p>
        </div>
      )}
    </div>
  );
}

// Shared Components
function AllergiesSection({ allergens }: { allergens?: PatientData['allergens'] }) {
  return (
    <div className="bg-white border rounded-lg p-4">
      <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-red-500" />
        Allergies
      </h4>
      {allergens && allergens.length > 0 ? (
        <div className="space-y-2">
          {allergens.map((allergen, i) => (
            <div key={i} className="p-2 bg-red-50 rounded-lg text-sm">
              <span className="font-medium text-gray-900">{allergen.substance}</span>
              <span className="text-gray-600"> - {allergen.reaction}</span>
              <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                allergen.severity === 'severe' ? 'bg-red-500 text-white' :
                allergen.severity === 'moderate' ? 'bg-orange-500 text-white' : 'bg-yellow-500 text-white'
              }`}>
                {allergen.severity}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-green-600">No known allergies</p>
      )}
    </div>
  );
}

function MedicationsSection({ medications }: { medications?: string[] }) {
  return (
    <div className="bg-white border rounded-lg p-4">
      <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
        <Pill className="w-4 h-4 text-blue-500" />
        Current Medications
      </h4>
      {medications && medications.length > 0 ? (
        <ul className="space-y-1 text-sm text-gray-600">
          {medications.map((med, i) => (
            <li key={i} className="flex items-center gap-2 p-1.5 bg-blue-50 rounded">
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
              {med}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gray-500">No current medications</p>
      )}
    </div>
  );
}
