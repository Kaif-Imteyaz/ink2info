'use client';

/** Auth Page */

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useUser, UserRole } from '@/components/shared/UserContext';
import {
  Stethoscope,
  User,
  Pill,
  Ambulance,
  Mail,
  Lock,
  Phone,
  ArrowRight,
  Loader2,
  AlertCircle,
  Building,
  FileText,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001';

const ROLES = [
  { id: 'doctor' as UserRole, label: 'Doctor', icon: Stethoscope, color: 'blue', redirect: '/doctor' },
  { id: 'patient' as UserRole, label: 'Patient', icon: User, color: 'green', redirect: '/patient' },
  { id: 'chemist' as UserRole, label: 'Pharmacist', icon: Pill, color: 'purple', redirect: '/chemist' },
  { id: 'paramedic' as UserRole, label: 'Paramedic', icon: Ambulance, color: 'red', redirect: '/paramedic' },
];

export default function AuthPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser } = useUser();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>('patient');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Pre-select role from URL query param
  useEffect(() => {
    const roleParam = searchParams.get('role') as UserRole | null;
    if (roleParam && ROLES.some(r => r.id === roleParam)) {
      setSelectedRole(roleParam);
      setMode('signup'); // If coming with role, likely wants to sign up
    }
  }, [searchParams]);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      router.push(`/${user.role}`);
    }
  }, [user, router]);

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  // Doctor-specific
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [hospital, setHospital] = useState('');
  const [specialization, setSpecialization] = useState('');
  // Chemist-specific
  const [pharmacyName, setPharmacyName] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const roleConfig = ROLES.find(r => r.id === selectedRole)!;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        // Login
        const res = await fetch(`${API_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.detail || 'Invalid email or password');
        }

        const user = await res.json();
        setUser(user);

        // Redirect based on role
        const redirect = ROLES.find(r => r.id === user.role)?.redirect || '/';
        router.push(redirect);
      } else {
        // Signup
        const body: Record<string, string> = {
          name,
          email,
          password,
          phone,
          role: selectedRole,
        };

        // Add role-specific fields
        if (selectedRole === 'doctor') {
          if (registrationNumber) body.registration_number = registrationNumber;
          if (hospital) body.hospital = hospital;
          if (specialization) body.specialization = specialization;
        } else if (selectedRole === 'chemist') {
          if (pharmacyName) body.pharmacy_name = pharmacyName;
          if (licenseNumber) body.license_number = licenseNumber;
        }

        const res = await fetch(`${API_URL}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.detail || 'Registration failed');
        }

        const user = await res.json();
        setUser(user);
        router.push(roleConfig.redirect);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const getColorClasses = (color: string) => ({
    bg: color === 'blue' ? 'bg-blue-500' : color === 'green' ? 'bg-green-500' : color === 'purple' ? 'bg-purple-500' : 'bg-red-500',
    bgLight: color === 'blue' ? 'bg-blue-50' : color === 'green' ? 'bg-green-50' : color === 'purple' ? 'bg-purple-50' : 'bg-red-50',
    border: color === 'blue' ? 'border-blue-500' : color === 'green' ? 'border-green-500' : color === 'purple' ? 'border-purple-500' : 'border-red-500',
    text: color === 'blue' ? 'text-blue-600' : color === 'green' ? 'text-green-600' : color === 'purple' ? 'text-purple-600' : 'text-red-600',
    ring: color === 'blue' ? 'ring-blue-500' : color === 'green' ? 'ring-green-500' : color === 'purple' ? 'ring-purple-500' : 'ring-red-500',
    hover: color === 'blue' ? 'hover:bg-blue-600' : color === 'green' ? 'hover:bg-green-600' : color === 'purple' ? 'hover:bg-purple-600' : 'hover:bg-red-600',
  });

  const colors = getColorClasses(roleConfig.color);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Left: Branding */}
      <div className={`hidden lg:flex lg:w-1/2 ${colors.bg} flex-col justify-center items-center p-12 text-white`}>
        <div className="max-w-md text-center">
          <h1 className="text-4xl font-bold mb-4">Ink2Info</h1>
          <p className="text-xl opacity-90 mb-8">
            Digital prescription management for modern healthcare
          </p>
          <div className="space-y-4 text-left">
            <div className="flex items-center gap-3 bg-white/10 rounded-lg p-3">
              <Stethoscope className="w-6 h-6" />
              <span>Write prescriptions digitally</span>
            </div>
            <div className="flex items-center gap-3 bg-white/10 rounded-lg p-3">
              <FileText className="w-6 h-6" />
              <span>AI-powered text extraction</span>
            </div>
            <div className="flex items-center gap-3 bg-white/10 rounded-lg p-3">
              <User className="w-6 h-6" />
              <span>Role-based secure access</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Auth Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md">
          {/* Logo for mobile */}
          <div className="lg:hidden text-center mb-8">
            <h1 className={`text-3xl font-bold ${colors.text}`}>Ink2Info</h1>
          </div>

          {/* Mode Toggle */}
          <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
            <button
              onClick={() => setMode('login')}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
                mode === 'login' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
                mode === 'signup' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Role Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {mode === 'login' ? 'Login as' : 'I am a'}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {ROLES.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.id;
                const rc = getColorClasses(role.color);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRole(role.id)}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      isSelected
                        ? `${rc.border} ${rc.bgLight}`
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isSelected ? rc.text : 'text-gray-400'}`} />
                    <span className={`text-xs font-medium ${isSelected ? rc.text : 'text-gray-500'}`}>
                      {role.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name (signup only) */}
            {mode === 'signup' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dr. John Doe"
                    required
                    className="w-full pl-10 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-offset-0 focus:border-transparent text-gray-900 transition-all"
                    style={{ outlineColor: roleConfig.color }}
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-offset-0 focus:border-transparent text-gray-900 transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full pl-10 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-offset-0 focus:border-transparent text-gray-900 transition-all"
                />
              </div>
            </div>

            {/* Phone (signup only) */}
            {mode === 'signup' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    required
                    className="w-full pl-10 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-offset-0 focus:border-transparent text-gray-900 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Doctor-specific fields */}
            {mode === 'signup' && selectedRole === 'doctor' && (
              <div className="space-y-4 pt-2 border-t">
                <p className="text-xs text-gray-500">Doctor Details (Optional)</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder="Reg. Number"
                      className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      placeholder="Specialization"
                      className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900"
                    />
                  </div>
                </div>
                <div className="relative">
                  <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value)}
                    placeholder="Hospital / Clinic Name"
                    className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm text-gray-900"
                  />
                </div>
              </div>
            )}

            {/* Chemist-specific fields */}
            {mode === 'signup' && selectedRole === 'chemist' && (
              <div className="space-y-4 pt-2 border-t">
                <p className="text-xs text-gray-500">Pharmacy Details (Optional)</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="Pharmacy Name"
                      className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="License Number"
                      className="w-full px-3 py-2 border rounded-lg text-sm text-gray-900"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded-xl text-white font-medium transition-all flex items-center justify-center gap-2 ${colors.bg} ${colors.hover} disabled:opacity-50`}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {mode === 'login' ? 'Login' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Credentials */}
          {mode === 'login' && (
            <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-sm font-medium text-amber-800 mb-2">Demo Accounts</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => { setEmail('demo@doctor.com'); setPassword('demo1234'); setSelectedRole('doctor'); }}
                  className="bg-white p-2 rounded-lg text-left hover:bg-blue-50 transition-colors"
                >
                  <span className="text-gray-500">Doctor</span>
                  <p className="font-mono text-gray-700">demo@doctor.com</p>
                </button>
                <button
                  type="button"
                  onClick={() => { setEmail('demo@patient.com'); setPassword('demo1234'); setSelectedRole('patient'); }}
                  className="bg-white p-2 rounded-lg text-left hover:bg-green-50 transition-colors"
                >
                  <span className="text-gray-500">Patient</span>
                  <p className="font-mono text-gray-700">demo@patient.com</p>
                </button>
                <button
                  type="button"
                  onClick={() => { setEmail('demo@chemist.com'); setPassword('demo1234'); setSelectedRole('chemist'); }}
                  className="bg-white p-2 rounded-lg text-left hover:bg-purple-50 transition-colors"
                >
                  <span className="text-gray-500">Chemist</span>
                  <p className="font-mono text-gray-700">demo@chemist.com</p>
                </button>
                <button
                  type="button"
                  onClick={() => { setEmail('demo@paramedic.com'); setPassword('demo1234'); setSelectedRole('paramedic'); }}
                  className="bg-white p-2 rounded-lg text-left hover:bg-red-50 transition-colors"
                >
                  <span className="text-gray-500">Paramedic</span>
                  <p className="font-mono text-gray-700">demo@paramedic.com</p>
                </button>
              </div>
              <p className="text-xs text-amber-600 mt-2">Click to auto-fill credentials</p>
            </div>
          )}

          {/* Footer */}
          <div className="mt-6 text-center">
            <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
