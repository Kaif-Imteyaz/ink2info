'use client';

/**
 * PatientInfoPanel
 * Displays:
 * - Patient basic info
 * - Allergies (critical info)
 * - Current medications
 * - Medical history / chronic conditions
 * - Emergency contacts
 */

import { useState } from 'react';
import {
  User,
  AlertTriangle,
  Pill,
  History,
  Phone,
  ChevronDown,
  ChevronUp,
  Heart,
  Droplet,
} from 'lucide-react';

interface PatientData {
  id: string;
  name: string;
  age: string;
  sex: string;
  phone: string;
  uhid?: string;
  blood_type?: string;
  allergens?: { substance: string; reaction: string; severity: string }[];
  current_medications?: string[];
  chronic_conditions?: string[];
  emergency_contacts?: { name: string; phone: string; relationship: string }[];
}

interface PatientInfoPanelProps {
  patient: PatientData;
}

export function PatientInfoPanel({ patient }: PatientInfoPanelProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['allergies', 'medications'])
  );

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const hasAllergies = patient.allergens && patient.allergens.length > 0;
  const hasMedications = patient.current_medications && patient.current_medications.length > 0;
  const hasConditions = patient.chronic_conditions && patient.chronic_conditions.length > 0;
  const hasEmergencyContacts = patient.emergency_contacts && patient.emergency_contacts.length > 0;

  return (
    <div className="w-72 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      {/* Patient Header */}
      <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-white">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <span className="text-xl font-bold text-blue-600">
              {patient.name?.charAt(0) || 'P'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">{patient.name}</h3>
            <p className="text-sm text-gray-500">
              {patient.age} yrs, {patient.sex}
            </p>
          </div>
        </div>

        <div className="mt-3 flex gap-2 flex-wrap">
          <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
            UHID: {patient.uhid || 'N/A'}
          </span>
          {patient.blood_type && (
            <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full flex items-center gap-1">
              <Droplet className="w-3 h-3" />
              {patient.blood_type}
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Allergies Section - Always visible if present */}
        <div className="border-b border-gray-100">
          <button
            onClick={() => toggleSection('allergies')}
            className={`w-full px-4 py-3 flex items-center justify-between ${
              hasAllergies ? 'bg-red-50' : 'bg-gray-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className={`w-4 h-4 ${hasAllergies ? 'text-red-500' : 'text-gray-400'}`} />
              <span className={`font-medium text-sm ${hasAllergies ? 'text-red-700' : 'text-gray-600'}`}>
                Allergies {hasAllergies && `(${patient.allergens!.length})`}
              </span>
            </div>
            {expandedSections.has('allergies') ? (
              <ChevronUp className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {expandedSections.has('allergies') && (
            <div className="px-4 py-2 space-y-2">
              {hasAllergies ? (
                patient.allergens!.map((allergen, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded-lg text-sm ${
                      allergen.severity === 'severe'
                        ? 'bg-red-100 border border-red-200'
                        : allergen.severity === 'moderate'
                        ? 'bg-orange-100 border border-orange-200'
                        : 'bg-yellow-100 border border-yellow-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">{allergen.substance}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${
                          allergen.severity === 'severe'
                            ? 'bg-red-500 text-white'
                            : allergen.severity === 'moderate'
                            ? 'bg-orange-500 text-white'
                            : 'bg-yellow-500 text-white'
                        }`}
                      >
                        {allergen.severity}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{allergen.reaction}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-green-600 py-2">No known allergies</p>
              )}
            </div>
          )}
        </div>

        {/* Current Medications Section */}
        <div className="border-b border-gray-100">
          <button
            onClick={() => toggleSection('medications')}
            className="w-full px-4 py-3 flex items-center justify-between bg-white hover:bg-gray-50"
          >
            <div className="flex items-center gap-2">
              <Pill className="w-4 h-4 text-blue-500" />
              <span className="font-medium text-sm text-gray-700">
                Current Medications {hasMedications && `(${patient.current_medications!.length})`}
              </span>
            </div>
            {expandedSections.has('medications') ? (
              <ChevronUp className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {expandedSections.has('medications') && (
            <div className="px-4 py-2">
              {hasMedications ? (
                <ul className="space-y-1">
                  {patient.current_medications!.map((med, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg text-sm text-gray-700"
                    >
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                      {med}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500 py-2">No current medications</p>
              )}
            </div>
          )}
        </div>

        {/* Chronic Conditions Section */}
        <div className="border-b border-gray-100">
          <button
            onClick={() => toggleSection('conditions')}
            className="w-full px-4 py-3 flex items-center justify-between bg-white hover:bg-gray-50"
          >
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-purple-500" />
              <span className="font-medium text-sm text-gray-700">
                Chronic Conditions {hasConditions && `(${patient.chronic_conditions!.length})`}
              </span>
            </div>
            {expandedSections.has('conditions') ? (
              <ChevronUp className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {expandedSections.has('conditions') && (
            <div className="px-4 py-2">
              {hasConditions ? (
                <div className="flex flex-wrap gap-1.5">
                  {patient.chronic_conditions!.map((condition, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full"
                    >
                      {condition}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 py-2">No chronic conditions</p>
              )}
            </div>
          )}
        </div>

        {/* Emergency Contacts Section */}
        <div className="border-b border-gray-100">
          <button
            onClick={() => toggleSection('emergency')}
            className="w-full px-4 py-3 flex items-center justify-between bg-white hover:bg-gray-50"
          >
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-green-500" />
              <span className="font-medium text-sm text-gray-700">
                Emergency Contacts {hasEmergencyContacts && `(${patient.emergency_contacts!.length})`}
              </span>
            </div>
            {expandedSections.has('emergency') ? (
              <ChevronUp className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {expandedSections.has('emergency') && (
            <div className="px-4 py-2 space-y-2">
              {hasEmergencyContacts ? (
                patient.emergency_contacts!.map((contact, i) => (
                  <div key={i} className="p-2 bg-green-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-gray-900">{contact.name}</span>
                      <span className="text-xs text-gray-500">{contact.relationship}</span>
                    </div>
                    <a
                      href={`tel:${contact.phone}`}
                      className="text-sm text-green-600 hover:underline"
                    >
                      {contact.phone}
                    </a>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500 py-2">No emergency contacts</p>
              )}
            </div>
          )}
        </div>

        {/* Patient Phone */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Phone className="w-4 h-4" />
            <span>Patient: </span>
            <a href={`tel:${patient.phone}`} className="text-blue-600 hover:underline">
              {patient.phone}
            </a>
          </div>
        </div>
      </div>

      {/* Quick Actions Footer */}
      <div className="p-3 border-t border-gray-200 bg-gray-50">
        <div className="text-[10px] text-gray-400 text-center">
          Patient medical history is displayed for reference during consultation
        </div>
      </div>
    </div>
  );
}
