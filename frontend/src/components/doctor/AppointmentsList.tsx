'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  status: string;
  notes?: string;
  patient_name?: string;
}

interface AppointmentsListProps {
  doctorId?: string;
}

export function AppointmentsList({ doctorId }: AppointmentsListProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (doctorId) {
      fetchAppointments();
    }
  }, [doctorId]);

  const fetchAppointments = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/appointments/doctor/${doctorId}`
      );
      if (!response.ok) throw new Error('Failed to fetch appointments');
      const data = await response.json();

      // Fetch patient names for each appointment
      const appointmentsWithNames = await Promise.all(
        data.map(async (apt: Appointment) => {
          try {
            const patientRes = await fetch(
              `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/patients/${apt.patient_id}`
            );
            if (patientRes.ok) {
              const patient = await patientRes.json();
              return { ...apt, patient_name: patient.name };
            }
          } catch (e) {
            console.error('Error fetching patient:', e);
          }
          return apt;
        })
      );

      setAppointments(appointmentsWithNames);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      date: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      time: date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-700';
      case 'scheduled': return 'bg-blue-100 text-blue-700';
      case 'cancelled': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          <div className="h-16 bg-gray-200 rounded" />
          <div className="h-16 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  const upcomingAppointments = appointments.filter(a => a.status === 'scheduled');
  const recentAppointments = appointments.filter(a => a.status === 'completed').slice(0, 3);

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold text-gray-900">Appointments</h2>
      </div>

      {/* Upcoming */}
      {upcomingAppointments.length > 0 && (
        <div className="p-4 border-b bg-blue-50">
          <h3 className="text-sm font-medium text-blue-800 mb-3">Upcoming</h3>
          <div className="space-y-2">
            {upcomingAppointments.map((apt) => {
              const { date, time } = formatDate(apt.date);
              return (
                <Link
                  key={apt.id}
                  href={`/doctor/patient/${apt.patient_id}`}
                  className="flex items-center justify-between p-3 bg-white rounded-lg hover:shadow-md transition-shadow"
                >
                  <div>
                    <p className="font-medium text-gray-900">{apt.patient_name || 'Unknown'}</p>
                    <p className="text-sm text-gray-500">{apt.notes || 'General checkup'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-blue-600">{date}</p>
                    <p className="text-sm text-gray-500">{time}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-gray-600 mb-3">Recent</h3>
        {recentAppointments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No recent appointments</p>
        ) : (
          <div className="space-y-2">
            {recentAppointments.map((apt) => {
              const { date, time } = formatDate(apt.date);
              return (
                <Link
                  key={apt.id}
                  href={`/doctor/patient/${apt.patient_id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                      <span className="text-gray-600 font-medium">
                        {(apt.patient_name || 'U').charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{apt.patient_name || 'Unknown'}</p>
                      <p className="text-xs text-gray-500">{date} at {time}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs ${getStatusColor(apt.status)}`}>
                    {apt.status}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
