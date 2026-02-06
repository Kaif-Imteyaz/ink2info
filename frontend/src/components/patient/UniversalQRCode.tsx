'use client';

/** QR Code Component */

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, Check, QrCode, Share2, X, Maximize2 } from 'lucide-react';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Standard QR size for mobile scanning: 5cm x 5cm at 300 DPI = ~590px
const DOWNLOAD_QR_SIZE = 600;

interface UniversalQRCodeProps {
  patientId: string;
  patientName: string;
  size?: number;
  compact?: boolean;
}

export function UniversalQRCode({ patientId, patientName, size = 200, compact = false }: UniversalQRCodeProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrHighRes, setQrHighRes] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [shareSupported, setShareSupported] = useState(false);

  const qrUrl = `${APP_URL}/p/${patientId}`;

  useEffect(() => {
    setShareSupported(typeof navigator !== 'undefined' && !!navigator.share);
  }, []);

  useEffect(() => {
    generateQR();
  }, [patientId, size, compact]);

  const generateQR = async () => {
    setLoading(true);
    setError('');
    try {
      const qrSize = compact ? 64 : size;

      // Generate display QR
      const dataUrl = await QRCode.toDataURL(qrUrl, {
        width: qrSize,
        margin: compact ? 1 : 2,
        color: { dark: '#1e40af', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });
      setQrDataUrl(dataUrl);

      // Generate high-res QR for download (5cm at 300 DPI)
      const highResUrl = await QRCode.toDataURL(qrUrl, {
        width: DOWNLOAD_QR_SIZE,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });
      setQrHighRes(highResUrl);
    } catch (err) {
      console.error('Error generating QR:', err);
      setError('Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleDownload = () => {
    if (!qrHighRes) return;
    const link = document.createElement('a');
    link.download = `qr-${patientName.replace(/\s+/g, '-').toLowerCase()}-5cm.png`;
    link.href = qrHighRes;
    link.click();
  };

  const handleShare = async () => {
    if (!navigator.share) return;

    try {
      // Try sharing with image first
      if (qrHighRes) {
        const response = await fetch(qrHighRes);
        const blob = await response.blob();
        const file = new File([blob], `qr-${patientName}.png`, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${patientName}'s Medical QR Code`,
            text: 'Scan this QR code to access medical records',
            files: [file],
          });
          return;
        }
      }

      // Fallback to URL only
      await navigator.share({
        title: `${patientName}'s Medical QR Code`,
        text: 'Access medical records via this link',
        url: qrUrl,
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Share failed:', err);
      }
    }
  };

  // Enlarged Modal
  const Modal = () => (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
      onClick={() => setShowModal(false)}
    >
      <div
        className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Patient QR Code</h3>
          </div>
          <button
            onClick={() => setShowModal(false)}
            className="p-1.5 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Large QR */}
        <div className="w-full aspect-square border-2 border-blue-200 rounded-xl flex items-center justify-center bg-white p-4 mb-4">
          <img
            src={qrHighRes || qrDataUrl}
            alt={`QR Code for ${patientName}`}
            className="w-full h-full object-contain"
          />
        </div>

        {/* Patient Info */}
        <div className="text-center mb-4">
          <p className="font-semibold text-gray-900">{patientName}</p>
          <p className="text-xs text-gray-500 mt-1">Scan to access medical records</p>
        </div>

        {/* Role Info */}
        <div className="p-3 bg-gray-50 rounded-lg mb-4">
          <p className="text-xs text-gray-600 mb-2">Healthcare providers select their role after scanning:</p>
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <span className="text-gray-700"><strong>Doctor</strong> - Full medical history</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              <span className="text-gray-700"><strong>Pharmacist</strong> - Prescriptions only</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              <span className="text-gray-700"><strong>Emergency</strong> - Allergies & contacts</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={handleCopyLink}
            className="flex flex-col items-center gap-1 p-3 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
          >
            {copied ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5 text-gray-600" />}
            <span className="text-xs text-gray-600">{copied ? 'Copied!' : 'Copy'}</span>
          </button>
          <button
            onClick={handleDownload}
            className="flex flex-col items-center gap-1 p-3 bg-blue-100 hover:bg-blue-200 rounded-lg transition-colors"
          >
            <Download className="w-5 h-5 text-blue-600" />
            <span className="text-xs text-blue-600">Download</span>
          </button>
          {shareSupported && (
            <button
              onClick={handleShare}
              className="flex flex-col items-center gap-1 p-3 bg-green-100 hover:bg-green-200 rounded-lg transition-colors"
            >
              <Share2 className="w-5 h-5 text-green-600" />
              <span className="text-xs text-green-600">Share</span>
            </button>
          )}
          {!shareSupported && (
            <button
              onClick={handleCopyLink}
              className="flex flex-col items-center gap-1 p-3 bg-green-100 hover:bg-green-200 rounded-lg transition-colors"
            >
              <Share2 className="w-5 h-5 text-green-600" />
              <span className="text-xs text-green-600">Copy URL</span>
            </button>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 mt-3">
          Download size: 5cm × 5cm (print-ready)
        </p>
      </div>
    </div>
  );

  // Compact mode for header
  if (compact) {
    return (
      <>
        <div
          className="relative"
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
        >
          <div className="flex items-center gap-2">
            {/* Clickable QR */}
            <div
              onClick={() => setShowModal(true)}
              className="w-14 h-14 border-2 border-blue-200 rounded-lg flex items-center justify-center bg-white overflow-hidden cursor-pointer hover:border-blue-400 hover:shadow-md transition-all relative group"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-blue-500"></div>
              ) : error ? (
                <QrCode className="w-8 h-8 text-red-400" />
              ) : (
                <>
                  <img
                    src={qrDataUrl}
                    alt={`QR Code for ${patientName}`}
                    className="w-full h-full object-contain"
                  />
                  {/* Enlarge icon on hover */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Maximize2 className="w-5 h-5 text-white" />
                  </div>
                </>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-1">
              <button
                onClick={handleCopyLink}
                className="p-1.5 bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                title="Copy link"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-gray-600" />}
              </button>
              <button
                onClick={handleDownload}
                className="p-1.5 bg-blue-100 hover:bg-blue-200 rounded transition-colors"
                title="Download QR (5cm)"
              >
                <Download className="w-4 h-4 text-blue-600" />
              </button>
              {shareSupported && (
                <button
                  onClick={handleShare}
                  className="p-1.5 bg-green-100 hover:bg-green-200 rounded transition-colors"
                  title="Share"
                >
                  <Share2 className="w-4 h-4 text-green-600" />
                </button>
              )}
            </div>
          </div>

          {/* Hover tooltip - positioned to the RIGHT */}
          {showTooltip && (
            <div className="absolute top-0 right-full ml-3 z-50 w-56 p-3 bg-gray-900 text-white text-xs rounded-lg shadow-xl">
              <div className="flex items-center gap-2 mb-2">
                <QrCode className="w-4 h-4 text-blue-400" />
                <span className="font-medium">Patient QR Code</span>
              </div>
              <p className="text-gray-300 mb-2">
                Click to enlarge. Healthcare providers scan to access records based on their role:
              </p>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                  <span>Doctor - Full history</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
                  <span>Pharmacist - Rx only</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                  <span>Emergency - Allergies</span>
                </div>
              </div>
              {/* Arrow pointing left */}
              <div className="absolute top-4 -left-2 w-0 h-0 border-t-8 border-b-8 border-r-8 border-transparent border-r-gray-900"></div>
            </div>
          )}
        </div>

        {/* Modal */}
        {showModal && <Modal />}
      </>
    );
  }

  // Full size mode
  return (
    <>
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-2 mb-4">
          <QrCode className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-gray-900">Patient QR Code</h3>
        </div>

        <div className="flex flex-col items-center">
          {/* Clickable QR */}
          <div
            onClick={() => setShowModal(true)}
            className="w-52 h-52 border-2 border-blue-200 rounded-xl flex items-center justify-center bg-white overflow-hidden p-2 cursor-pointer hover:border-blue-400 hover:shadow-lg transition-all relative group"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
            ) : error ? (
              <div className="flex flex-col items-center text-red-500">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm mt-2">Error</span>
                <button onClick={generateQR} className="mt-2 text-xs text-blue-600 hover:underline">
                  Retry
                </button>
              </div>
            ) : (
              <>
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${patientName}`}
                  className="w-full h-full object-contain"
                />
                {/* Enlarge overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
                  <div className="flex items-center gap-2 text-white">
                    <Maximize2 className="w-6 h-6" />
                    <span className="text-sm font-medium">Click to enlarge</span>
                  </div>
                </div>
              </>
            )}
          </div>

          <p className="mt-3 font-medium text-gray-900">{patientName}</p>
          <p className="text-xs text-gray-500 mt-1">Scan to access patient records</p>

          <div className="mt-4 p-3 bg-blue-50 rounded-lg w-full">
            <p className="text-xs text-blue-700 text-center">
              When scanned, the viewer will be prompted to select their role
              (Doctor, Pharmacist, or Paramedic) before accessing records.
            </p>
          </div>

          {/* Action Buttons */}
          {!loading && !error && (
            <div className="flex gap-2 mt-4 w-full">
              <button
                onClick={handleCopyLink}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm text-gray-700 transition-colors"
              >
                {copied ? (
                  <><Check className="w-4 h-4 text-green-600" /><span className="text-green-600">Copied!</span></>
                ) : (
                  <><Copy className="w-4 h-4" /><span>Copy</span></>
                )}
              </button>
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm text-white transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
              {shareSupported && (
                <button
                  onClick={handleShare}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm text-white transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && <Modal />}
    </>
  );
}
