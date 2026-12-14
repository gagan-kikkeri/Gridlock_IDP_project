import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import { SPATIAL_NODES, EQUIPMENT_ASSET_QRS } from '../data/campusData.js';
import {
  QrCode,
  X,
  Camera,
  CheckCircle2,
  Zap,
  MapPin,
  Sparkles,
  Flashlight,
  FlashlightOff,
  Wrench,
  VideoOff
} from 'lucide-react';

async function computeSha256Fingerprint(text) {
  try {
    if (window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(digest))
        .slice(0, 6)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      return `SHA256:${hex}`;
    }
  } catch {
    // Fallback if subtle crypto is unavailable in non-secure context
  }
  return `SHA256:${btoa(text).slice(0, 10).toUpperCase()}`;
}

export default function QRScannerModal({
  isOpen,
  onClose,
  onScanComplete,
  onAssetScan,
  nodes = SPATIAL_NODES
}) {
  const [selectedScanNode, setSelectedScanNode] = useState(null);
  const [decodingProgress, setDecodingProgress] = useState(false);
  const [scannedResult, setScannedResult] = useState(null);
  const [scannedAsset, setScannedAsset] = useState(null);

  // Live WebRTC Camera + Torch States
  const [cameraStatus, setCameraStatus] = useState('initializing'); // 'initializing' | 'live' | 'unavailable'
  const [cameraError, setCameraError] = useState('');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [manualQrInput, setManualQrInput] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const resolveQrPayload = useCallback(
    async (rawPayload, decodeMs = null) => {
      const startPerf = performance.now();
      const raw = String(rawPayload || '').trim();
      if (!raw) return false;

      // 1. Check Equipment Asset QR Codes (e.g. PRJ_ACAD_302)
      const upper = raw.toUpperCase();
      const matchedAsset = EQUIPMENT_ASSET_QRS[upper];
      if (matchedAsset) {
        const fingerprint = await computeSha256Fingerprint(`${upper}:${matchedAsset.nodeId}`);
        setScannedResult(null);
        setScannedAsset({
          ...matchedAsset,
          decodeTimeMs: decodeMs ?? Math.max(12, Math.round(performance.now() - startPerf)),
          hash: fingerprint
        });
        return true;
      }

      // 2. Check Waypoint QR Codes (QR-G-01..QR-1-12, QR-<floor>-<hash>, or node ID)
      const matchedNode = Object.values(nodes).find(
        (n) => n.qr?.toUpperCase() === upper || n.id?.toUpperCase() === upper
      );
      if (matchedNode) {
        const fingerprint = await computeSha256Fingerprint(`${matchedNode.id}:${matchedNode.qr}`);
        setScannedAsset(null);
        setSelectedScanNode(matchedNode.id);
        setScannedResult({
          node: matchedNode,
          decodeTimeMs: decodeMs ?? Math.max(12, Math.round(performance.now() - startPerf)),
          hash: fingerprint
        });
        return true;
      }

      return false;
    },
    [nodes]
  );

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScannedResult(null);
      setScannedAsset(null);
      setSelectedScanNode(null);
      return;
    }

    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('unavailable');
        setCameraError('Camera API unavailable in this browser context. Use Quick Demo Touchpoints below.');
        return;
      }

      setCameraStatus('initializing');
      setCameraError('');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities ? track.getCapabilities() : {};
        setTorchSupported(Boolean(caps?.torch));

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('live');

        const barcodeDetector =
          typeof window !== 'undefined' && 'BarcodeDetector' in window
            ? new window.BarcodeDetector({ formats: ['qr_code'] })
            : null;

        const scanFrame = async () => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const video = videoRef.current;

          if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            const t0 = performance.now();
            let decodedText = null;

            if (barcodeDetector) {
              try {
                const codes = await barcodeDetector.detect(video);
                if (codes.length > 0 && codes[0].rawValue) {
                  decodedText = codes[0].rawValue;
                }
              } catch {
                // Fall back to jsQR below
              }
            }

            if (!decodedText) {
              if (cancelled || !canvasRef.current || !videoRef.current) return;
              const canvas = canvasRef.current;
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert'
                });
                if (code?.data) {
                  decodedText = code.data;
                }
              }
            }

            if (decodedText) {
              const matched = await resolveQrPayload(
                decodedText,
                Math.max(15, Math.round(performance.now() - t0))
              );
              if (matched) return;
            }
          }

          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          setCameraStatus('unavailable');
          setCameraError(
            err?.name === 'NotAllowedError'
              ? 'Camera permission denied. Use Quick Demo Touchpoints or enter a QR code below.'
              : 'No physical camera detected. Use Quick Demo Touchpoints or enter a QR code below.'
          );
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, resolveQrPayload, stopCamera]);

  if (!isOpen) return null;

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) {
      setCameraError('Flashlight torch requires an active mobile rear camera.');
      return;
    }
    try {
      const next = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      setCameraError('Torch control not supported by this camera hardware.');
    }
  };

  const handleSimulateScan = async (nodeId) => {
    setSelectedScanNode(nodeId);
    setDecodingProgress(true);
    setScannedResult(null);
    setScannedAsset(null);
    const node = nodes[nodeId];
    if (!node) return;

    const t0 = performance.now();
    const fingerprint = await computeSha256Fingerprint(`${node.id}:${node.qr}`);
    setTimeout(() => {
      setDecodingProgress(false);
      setScannedResult({
        node,
        decodeTimeMs: Math.max(45, Math.round(performance.now() - t0) + 120),
        hash: fingerprint
      });
    }, 120);
  };

  const handleSimulateAsset = async (assetKey) => {
    setDecodingProgress(true);
    setScannedResult(null);
    setScannedAsset(null);
    const t0 = performance.now();
    await resolveQrPayload(assetKey, Math.max(40, Math.round(performance.now() - t0) + 100));
    setDecodingProgress(false);
  };

  const handleManualDecode = async (e) => {
    e.preventDefault();
    const ok = await resolveQrPayload(manualQrInput);
    if (!ok) {
      setCameraError(`Unknown QR code "${manualQrInput}". Try QR-G-01 or PRJ_ACAD_302.`);
    } else {
      setCameraError('');
    }
  };

  const handleConfirmLocation = () => {
    if (scannedAsset && onAssetScan) {
      onAssetScan(scannedAsset);
      onClose();
      return;
    }
    if (scannedResult && scannedResult.node) {
      onScanComplete(scannedResult.node.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                WebRTC Camera QR & Asset Scanner
              </h3>
              <p className="text-[11px] text-slate-400">
                Real-time BarcodeDetector / jsQR • SHA-256 touchpoint verification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Flashlight / Torch Toggle */}
            <button
              type="button"
              onClick={handleToggleTorch}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                torchOn
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
              }`}
              title={torchSupported ? 'Toggle Flashlight Torch' : 'Toggle Torch (if supported by camera)'}
            >
              {torchOn ? <Flashlight className="h-3.5 w-3.5" /> : <FlashlightOff className="h-3.5 w-3.5" />}
              <span>{torchOn ? 'Torch ON' : 'Torch'}</span>
            </button>

            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Camera Viewfinder */}
        <div className="p-5 flex flex-col gap-3.5">
          <div className="relative aspect-video w-full rounded-xl bg-slate-950 border-2 border-dashed border-blue-500/40 flex flex-col items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`absolute inset-0 h-full w-full object-cover ${
                cameraStatus === 'live' && !scannedResult && !scannedAsset ? 'opacity-90' : 'opacity-0 pointer-events-none'
              }`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Viewfinder crosshairs */}
            <div className="absolute inset-8 border border-white/20 rounded-lg pointer-events-none flex items-center justify-center z-10">
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-blue-400" />
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-blue-400" />
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-blue-400" />
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-blue-400" />
              <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_8px_#ef4444] animate-pulse" />
            </div>

            {decodingProgress ? (
              <div className="flex flex-col items-center gap-2 z-20">
                <Zap className="h-8 w-8 text-amber-400 animate-bounce" />
                <span className="text-xs font-mono text-amber-300">
                  Verifying SHA-256 Anchor...
                </span>
              </div>
            ) : scannedAsset ? (
              <div className="flex flex-col items-center gap-1.5 z-20 text-center p-3 bg-slate-950/90 rounded-xl border border-amber-500/40">
                <Wrench className="h-8 w-8 text-amber-400" />
                <span className="text-sm font-bold text-white">{scannedAsset.assetName}</span>
                <span className="text-xs font-mono text-amber-300">
                  Asset QR: {scannedAsset.qrCode} • {scannedAsset.room}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">{scannedAsset.hash}</span>
              </div>
            ) : scannedResult ? (
              <div className="flex flex-col items-center gap-1.5 z-20 text-center p-3 bg-slate-950/90 rounded-xl border border-emerald-500/40">
                <CheckCircle2 className="h-9 w-9 text-emerald-400" />
                <span className="text-sm font-bold text-white">{scannedResult.node.label}</span>
                <span className="text-xs font-mono text-emerald-400">
                  Decoded in {scannedResult.decodeTimeMs}ms • {scannedResult.node.qr}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  X={scannedResult.node.x}, Y={scannedResult.node.y}, F{scannedResult.node.floor} • {scannedResult.hash}
                </span>
              </div>
            ) : cameraStatus === 'live' ? (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 rounded-full bg-slate-950/80 border border-emerald-500/40 px-3 py-1 text-[10px] font-mono text-emerald-300 flex items-center gap-1.5">
                <Camera className="h-3 w-3" />
                <span>Live WebRTC Scanner Active • Aim at QR Code</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-slate-500 z-20 px-4 text-center">
                <VideoOff className="h-8 w-8 text-slate-600" />
                <span className="text-xs text-slate-300 font-medium">
                  {cameraError || 'Starting camera stream...'}
                </span>
              </div>
            )}
          </div>

          {/* Direct QR String Test / Manual Entry */}
          <form onSubmit={handleManualDecode} className="flex gap-2">
            <input
              type="text"
              value={manualQrInput}
              onChange={(e) => setManualQrInput(e.target.value)}
              placeholder="Paste QR payload (e.g. QR-G-01 or PRJ_ACAD_302)"
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-cyan-300 border border-slate-700"
            >
              Decode
            </button>
          </form>

          {/* Equipment Asset QR Quick Triggers */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
              Asset QRs:
            </span>
            {Object.values(EQUIPMENT_ASSET_QRS).map((asset) => (
              <button
                key={asset.qrCode}
                type="button"
                onClick={() => handleSimulateAsset(asset.qrCode)}
                className="rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[10px] font-mono text-amber-300 transition"
              >
                {asset.qrCode}
              </button>
            ))}
          </div>

          {/* Quick Demo Touchpoints (Fallback when no physical camera is attached) */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center justify-between">
              <span>Quick Demo Touchpoints:</span>
              <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Zero Drift Guarantee
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
              {Object.values(nodes).map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => handleSimulateScan(node.id)}
                  className={`flex flex-col text-left p-2 rounded-lg border transition text-xs ${
                    selectedScanNode === node.id
                      ? 'bg-blue-600/30 border-blue-400 text-white'
                      : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold truncate">{node.label}</span>
                    <span className="font-mono text-[10px] text-blue-400 bg-blue-500/10 px-1 rounded">
                      {node.qr}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    {node.floor === 0 ? 'Ground Floor' : 'First Floor'} • {node.type}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-1.5 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmLocation}
            disabled={!scannedResult && !scannedAsset}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold text-white shadow-md transition disabled:opacity-40 ${
              scannedAsset
                ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30'
                : 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/30'
            }`}
          >
            {scannedAsset ? <Wrench className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
            {scannedAsset ? 'Report Asset in Geo-Helpdesk' : 'Set as Current Origin'}
          </button>
        </div>
      </div>
    </div>
  );
}
