'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type UserRole = 'doctor' | 'patient' | 'chemist' | 'paramedic';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email?: string;
  phone: string;
  // Doctor fields
  registration_number?: string;
  hospital?: string;
  specialization?: string;
  // Chemist fields
  pharmacy_name?: string;
  license_number?: string;
}

interface UserContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  isLoading: boolean;
  login: (userId: string) => Promise<void>;
  logout: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load user from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem('ink2info_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('ink2info_user');
      }
    }
    setIsLoading(false);
  }, []);

  // Save user to localStorage when it changes
  useEffect(() => {
    if (user) {
      localStorage.setItem('ink2info_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('ink2info_user');
    }
  }, [user]);

  const login = async (userId: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/users/${userId}`);
      if (!response.ok) throw new Error('User not found');
      const userData = await response.json();
      setUser(userData);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <UserContext.Provider value={{ user, setUser, isLoading, login, logout }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
