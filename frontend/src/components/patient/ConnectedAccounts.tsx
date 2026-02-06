'use client';

import React, { useState, useEffect } from 'react';

interface Provider {
  name: string;
  description: string;
  icon: string;
  color: string;
}

interface ExternalData {
  connected: boolean;
  provider_info: Provider;
  last_sync: string | null;
  data: any[];
}

interface ConnectedAccountsProps {
  patientId: string;
}

const providerIcons: Record<string, React.ReactNode> = {
  '1mg': (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
    </svg>
  ),
  'lalpath': (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.8 18.4L14 10.67V6.5l1.35-1.69c.26-.33.03-.81-.39-.81H9.04c-.42 0-.65.48-.39.81L10 6.5v4.17L4.2 18.4c-.49.66-.02 1.6.8 1.6h14c.82 0 1.29-.94.8-1.6z"/>
    </svg>
  ),
  'maxlab': (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z"/>
    </svg>
  ),
  'practo': (
    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 8c0-3.86-3.14-7-7-7S5 4.14 5 8c0 5.25 7 13 7 13s7-7.75 7-13zm-7-1c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm0 4c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z"/>
    </svg>
  )
};

export function ConnectedAccounts({ patientId }: ConnectedAccountsProps) {
  const [accounts, setAccounts] = useState<Record<string, ExternalData>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);

  useEffect(() => {
    fetchAccounts();
  }, [patientId]);

  const fetchAccounts = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/external/patient/${patientId}`
      );
      if (response.ok) {
        const data = await response.json();
        setAccounts(data);
      }
    } catch (error) {
      console.error('Error fetching accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const connectAccount = async (provider: string) => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/external/connect`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patient_id: patientId, provider })
        }
      );

      if (response.ok) {
        fetchAccounts();
      }
    } catch (error) {
      console.error('Error connecting account:', error);
    }
  };

  const syncAccount = async (provider: string) => {
    setSyncing(provider);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_WEB_API_URL || 'http://localhost:8001'}/api/external/sync/${provider}?patient_id=${patientId}`,
        { method: 'POST' }
      );

      if (response.ok) {
        fetchAccounts();
      }
    } catch (error) {
      console.error('Error syncing account:', error);
    } finally {
      setSyncing(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          <div className="h-20 bg-gray-200 rounded" />
          <div className="h-20 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold text-gray-900">Connected Health Apps (just a showcase)</h2>
        <p className="text-sm text-gray-500">Sync your medical data from other platforms</p>
      </div>

      <div className="divide-y">
        {Object.entries(accounts).map(([provider, data]) => (
          <div key={provider} className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: `${data.provider_info.color}20`, color: data.provider_info.color }}
                >
                  {providerIcons[provider] || (
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm3 1h6v4H7V5zm6 6H7v2h6v-2z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">{data.provider_info.name}</h3>
                  <p className="text-sm text-gray-500">{data.provider_info.description}</p>
                </div>
              </div>

              {data.connected ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">
                    {data.last_sync
                      ? `Synced ${new Date(data.last_sync).toLocaleDateString()}`
                      : 'Never synced'}
                  </span>
                  <button
                    onClick={() => syncAccount(provider)}
                    disabled={syncing === provider}
                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg transition-colors disabled:opacity-50"
                  >
                    {syncing === provider ? (
                      <span className="flex items-center gap-1">
                        <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-gray-600"></div>
                        Syncing
                      </span>
                    ) : (
                      'Sync'
                    )}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => connectAccount(provider)}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
                >
                  Connect
                </button>
              )}
            </div>

            {/* Show synced data */}
            {data.connected && data.data.length > 0 && (
              <div className="mt-3 pl-15">
                <div className="text-xs text-gray-500 mb-2">Recent Activity:</div>
                <div className="space-y-1">
                  {data.data.slice(-2).map((item, i) => (
                    <div key={i} className="text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded">
                      {item.type === 'order' && `Order: ${item.items?.join(', ')}`}
                      {item.type === 'lab_report' && `Lab Report: ${item.tests?.map((t: any) => t.name).join(', ')}`}
                      {item.type === 'consultation' && `Consultation with ${item.doctor}`}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
