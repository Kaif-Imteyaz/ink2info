'use client';

/** QRScanner:
 * Opens the device camera and scans QR codes in real-time.
 * Works on both mobile and desktop browsers.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw } from 'lucide-react';

interface QRScannerProps {
  onScan: (data: string) => void;
}

export function QRScanner({ onScan }: QRScannerProps) {
  const [manualInput, setManualInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string>('');
  const [cameraStarted, setCameraStarted] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'qr-scanner-container';

  // Start camera scanner
  const startScanner = async () => {
    setError('');
    setIsScanning(true);

    try {
      // Create scanner instance if not exists
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(scannerContainerId);
      }

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1,
      };

      await scannerRef.current.start(
        { facingMode: 'environment' }, // Use back camera on mobile
        config,
        (decodedText) => {
          // QR code successfully scanned
          stopScanner();
          onScan(decodedText);
        },
        () => {
          // QR code scanning in progress - no QR found in current frame
        }
      );

      setCameraStarted(true);
    } catch (err: any) {
      console.error('Scanner error:', err);
      setIsScanning(false);
      setCameraStarted(false);

      if (err.message?.includes('Permission denied')) {
        setError('Camera access denied. Please allow camera permissions.');
      } else if (err.message?.includes('NotFoundError')) {
        setError('No camera found on this device.');
      } else {
        setError('Failed to start camera. Please try again.');
      }
    }
  };

  // Stop camera scanner
  const stopScanner = async () => {
    if (scannerRef.current && cameraStarted) {
      try {
        await scannerRef.current.stop();
        setCameraStarted(false);
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
    }
    setIsScanning(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current && cameraStarted) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, [cameraStarted]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualInput.trim()) {
      onScan(manualInput.trim());
      setManualInput('');
    }
  };

  return (
    
    <div className="bg-white rounded-xl shadow-sm overflow-hidden ">
      <div className="p-4 border-b bg-purple-50">
        <h2 className="text-lg font-semibold text-purple-900">Scan Patient QR Code</h2>
        <p className="text-sm text-purple-600">Scan to view patient records</p>
      </div>

      <div className="p-6">
        {/* Camera Scanner Area */}
        <div className="relative w-full max-w-sm mx-auto" style={{ minHeight: cameraStarted ? '320px' : '240px' }}>
          {/* Scanner container - html5-qrcode renders here */}
          {/* Using visibility instead of display:none so html5-qrcode can properly initialize */}
          <div
            id={scannerContainerId}
            className="w-full rounded-xl overflow-hidden bg-black"
            style={{
              visibility: cameraStarted ? 'visible' : 'hidden',
              height: cameraStarted ? '320px' : '0px',
              position: cameraStarted ? 'relative' : 'absolute',
            }}
          />

          {/* Placeholder when camera not started */}
          {!cameraStarted && (
            <div
              className={`
                w-full h-60 rounded-xl border-2
                ${error ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gradient-to-b from-gray-50 to-white'}
                flex items-center justify-center transition-colors
              `}
            >
              {isScanning ? (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-4"></div>
                  <p className="text-purple-600 font-medium">Starting camera...</p>
                </div>
              ) : error ? (
                <div className="text-center p-4">
                  <CameraOff className="w-16 h-16 mx-auto text-red-400 mb-4" />
                  <p className="text-red-600 font-medium mb-2">{error}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setError('');
                      startScanner();
                    }}
                    className="text-sm text-purple-600 hover:underline flex items-center gap-1 mx-auto"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="text-center p-6">
                  <Camera className="w-16 h-16 mx-auto text-purple-400 mb-4" />
                  <button
                    onClick={startScanner}
                    className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-medium transition-colors flex items-center gap-2 mx-auto shadow-lg"
                  >
                    <Camera className="w-5 h-5" />
                    Start Camera Scan
                  </button>
                  <p className="text-sm text-gray-400 mt-3">Position the QR code within the frame</p>
                </div>
              )}
            </div>
          )}

          {/* Scanner frame corners (only when camera active) */}
          {cameraStarted && (
            <>
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-purple-500 rounded-tl pointer-events-none"></div>
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-purple-500 rounded-tr pointer-events-none"></div>
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-purple-500 rounded-bl pointer-events-none"></div>
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-purple-500 rounded-br pointer-events-none"></div>
            </>
          )}
        </div>

        {/* Stop camera button */}
        {cameraStarted && (
          <div className="mt-4 text-center">
            <button
              onClick={stopScanner}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
            >
              Stop Camera
            </button>
          </div>
        )}

        {/* Manual Input */}
        <div className="mt-4">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">Or enter URL / QR data manually</span>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Paste QR URL or data here..."
              className="flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              Verify
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
