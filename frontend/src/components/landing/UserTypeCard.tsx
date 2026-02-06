'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useUser, UserRole } from '../shared/UserContext';

interface UserTypeCardProps {
  role: UserRole;
  title: string;
  description: string;
  features: string[];
  icon: React.ReactNode;
  color: string;
  userId?: string; // Optional demo user ID
}

export function UserTypeCard({ role, title, description, features, icon, color, userId }: UserTypeCardProps) {
  const router = useRouter();
  const { user, login } = useUser();
  const [isLoading, setIsLoading] = React.useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      // If user is logged in, go to their dashboard
      if (user) {
        router.push(`/${user.role}`);
        return;
      }

      // Try demo login if userId provided
      if (userId) {
        try {
          await login(userId);
          router.push(`/${role}`);
          return;
        } catch {
          // Demo user doesn't exist, go to auth
        }
      }

      // Redirect to auth page with role query param
      router.push(`/auth?role=${role}`);
    } finally {
      setIsLoading(false);
    }
  };

  const colorClasses: Record<string, { bg: string; border: string; text: string; hover: string }> = {
    blue: {
      bg: 'bg-blue-50',
      border: 'border-blue-200 hover:border-blue-400',
      text: 'text-blue-600',
      hover: 'hover:bg-blue-100'
    },
    green: {
      bg: 'bg-green-50',
      border: 'border-green-200 hover:border-green-400',
      text: 'text-green-600',
      hover: 'hover:bg-green-100'
    },
    purple: {
      bg: 'bg-purple-50',
      border: 'border-purple-200 hover:border-purple-400',
      text: 'text-purple-600',
      hover: 'hover:bg-purple-100'
    },
    red: {
      bg: 'bg-red-50',
      border: 'border-red-200 hover:border-red-400',
      text: 'text-red-600',
      hover: 'hover:bg-red-100'
    }
  };

  const colors = colorClasses[color] || colorClasses.blue;

  return (
    <button
      onClick={handleClick}
      disabled={isLoading}
      className={`
        relative w-full p-8 rounded-2xl border-2 transition-all duration-300
        ${colors.border} ${colors.hover}
        bg-white shadow-sm hover:shadow-lg
        text-left group
        disabled:opacity-50 disabled:cursor-not-allowed
      `}
    >
      {/* Icon */}
      <div className={`
        w-16 h-16 rounded-xl ${colors.bg} ${colors.text}
        flex items-center justify-center mb-6
        group-hover:scale-110 transition-transform duration-300
      `}>
        {icon}
      </div>

      {/* Title */}
      <h3 className="text-2xl font-bold text-gray-900 mb-2">{title}</h3>

      {/* Description */}
      <p className="text-gray-600 mb-6">{description}</p>

      {/* Features */}
      <ul className="space-y-2 mb-6">
        {features.map((feature, index) => (
          <li key={index} className="flex items-center gap-2 text-sm text-gray-500">
            <svg className={`w-4 h-4 ${colors.text}`} fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            {feature}
          </li>
        ))}
      </ul>

      {/* CTA */}
      <div className={`
        flex items-center gap-2 ${colors.text} font-semibold
        group-hover:gap-4 transition-all duration-300
      `}>
        {isLoading ? (
          <span>Loading...</span>
        ) : (
          <>
            <span>Continue as {title}</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </>
        )}
      </div>
    </button>
  );
}
