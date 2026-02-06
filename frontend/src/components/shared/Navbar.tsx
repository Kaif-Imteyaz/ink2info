'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUser, UserRole } from './UserContext';

interface NavbarProps {
  role: UserRole;
}

export function Navbar({ role }: NavbarProps) {
  const router = useRouter();
  const { user, logout } = useUser();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  const roleColors: Record<UserRole, string> = {
    doctor: 'bg-blue-600',
    patient: 'bg-green-600',
    chemist: 'bg-purple-600',
    paramedic: 'bg-red-600'
  };

  const roleLabels: Record<UserRole, string> = {
    doctor: 'Doctor Dashboard',
    patient: 'Patient Portal',
    chemist: 'Pharmacy Dashboard',
    paramedic: 'Paramedic Portal'
  };

  return (
    <nav className={`${roleColors[role]} text-white shadow-lg`}>
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <Link href={`/${role}`} className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
              <svg className={`w-5 h-5 text-${role === 'doctor' ? 'blue' : role === 'patient' ? 'green' : 'purple'}-600`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <span className="font-bold text-lg">Ink2Info</span>
              <span className="hidden md:inline text-sm opacity-80 ml-2">| {roleLabels[role]}</span>
            </div>
          </Link>

          {/* User Info & Actions */}
          <div className="flex items-center gap-4">
            {user ? (
              <>
                <div className="hidden md:flex items-center gap-2">
                  <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                    <span className="text-sm font-semibold">{user.name.charAt(0)}</span>
                  </div>
                  <span className="text-sm">{user.name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
