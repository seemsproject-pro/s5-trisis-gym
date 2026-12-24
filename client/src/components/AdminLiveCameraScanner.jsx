import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  RefreshCw,
  FlipHorizontal2,
  Maximize2,
  AlertTriangle,
  ScanLine
} from 'lucide-react';

const SCAN_INTERVAL_MS = 140;
const SAME_CODE_COOLDOWN_MS = 4500;

export default function AdminLiveCameraScanner({
  onDetect,
  isBusy = false,
  autoStart = true,
  fullscreenContainerRef = null
}) {
  const [isCameraOn, setIsCameraOn] = useState(Boolean(autoStart));
  const [cameraState, setCameraState] = useState(autoStart ? 'starting' : 'stopped'); // 'starting' | 'active' | 'stopped' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [activeDeviceId, setActiveDeviceId] = useState('');
  const [retryNonce, setRetryNonce] = useState(0);
  const [isMirrored, setIsMirrored] = useState(true);
  const [lastDetectedCode, setLastDetectedCode] = useState('');
  const [flashDetected, setFlashDetected] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const onDetectRef = useRef(onDetect);
  const isBusyRef = useRef(isBusy);
  const lastScanRef = useRef({ code: '', at: 0 });
  const flashTimerRef = useRef(null);

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  const stopCameraTracks = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startScanningLoop = useCallback(() => {
    if (scanTimerRef.current) clearInterval(scanTimerRef.current);

    scanTimerRef.current = setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }
      if (isBusyRef.current) return;

      // Skala maksimal 480px agar hemat CPU walau kamera stay-on seharian
      const scale = Math.min(1, 480 / video.videoWidth);
      const w = Math.max(160, Math.floor(video.videoWidth * scale));
      const h = Math.max(120, Math.floor(video.videoHeight * scale));

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });

      if (decoded?.data) {
        const cleanCode = String(decoded.data).trim();
        if (!cleanCode) return;

        const now = Date.now();
        if (
          lastScanRef.current.code === cleanCode &&
          now - lastScanRef.current.at < SAME_CODE_COOLDOWN_MS
        ) {
          return;
        }

        lastScanRef.current = { code: cleanCode, at: now };
        setLastDetectedCode(cleanCode);
        setFlashDetected(true);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => setFlashDetected(false), 1200);

        if (onDetectRef.current) {
          onDetectRef.current(cleanCode);
        }
      }
    }, SCAN_INTERVAL_MS);
  }, []);

  useEffect(() => {
    if (!isCameraOn) {
      stopCameraTracks();
      return undefined;
    }

    let cancelled = false;

    const initCamera = async () => {
      stopCameraTracks();
      setCameraState('starting');
      setErrorMsg('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setCameraState('error');
          setErrorMsg(
            'Browser ini tidak mendukung akses kamera atau halaman belum dibuka via localhost / HTTPS.'
          );
        }
        return;
      }

      try {
        const constraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
            : { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // Ambil daftar kamera setelah izin diberikan agar label kamera terlihat
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
          if (!cancelled) {
            setDevices(videoInputs);
            if (videoInputs.length > 0) {
              const activeTrack = stream.getVideoTracks()[0];
              const detectedId = activeTrack?.getSettings?.().deviceId || videoInputs[0].deviceId;
              setActiveDeviceId(detectedId);
            }
          }
        } catch {
          // Abaikan bila enumerateDevices tidak tersedia
        }

        if (!cancelled) {
          setCameraState('active');
          startScanningLoop();
        }
      } catch (err) {
        if (cancelled) return;
        setCameraState('error');
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setErrorMsg(
            'Izin kamera ditolak oleh browser. Klik ikon gembok/kamera di address bar lalu izinkan akses kamera.'
          );
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setErrorMsg(
            'Webcam / kamera tidak terdeteksi di komputer ini. Sambungkan webcam USB atau gunakan kolom ketik / USB barcode scanner di samping.'
          );
        } else if (err?.name === 'NotReadableError') {
          setErrorMsg(
            'Kamera sedang dipakai oleh aplikasi lain (mis. Zoom/OBS). Tutup aplikasi tersebut lalu klik Coba Lagi.'
          );
        } else {
          setErrorMsg(err?.message || 'Gagal menyalakan kamera webcam kasir.');
        }
      }
    };

    initCamera();

    return () => {
      cancelled = true;
      stopCameraTracks();
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [isCameraOn, selectedDeviceId, retryNonce, stopCameraTracks, startScanningLoop]);

  const handleToggleCamera = () => {
    setIsCameraOn((prev) => {
      const next = !prev;
      if (!next) {
        setCameraState('stopped');
      }
      return next;
    });
  };

  const handleRetry = () => {
    setIsCameraOn(true);
    setRetryNonce((n) => n + 1);
  };

  const handleToggleFullscreen = () => {
    const el = fullscreenContainerRef?.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="rounded-2xl bg-zinc-950/90 border border-white/10 overflow-hidden flex flex-col">
      {/* Control Bar Kamera Kasir */}
      <div className="px-3.5 py-2.5 bg-zinc-900/90 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              cameraState === 'active'
                ? 'bg-emerald-400 animate-pulse'
                : cameraState === 'starting'
                ? 'bg-amber-400 animate-pulse'
                : cameraState === 'error'
                ? 'bg-rose-400'
                : 'bg-zinc-500'
            }`}
          />
          <span className="text-[11px] font-bold text-white truncate">
            {cameraState === 'active'
              ? 'Kamera Kasir STAY ON • Siap Scan QR Member'
              : cameraState === 'starting'
              ? 'Menyalakan Kamera Webcam...'
              : cameraState === 'error'
              ? 'Kamera Tidak Tersedia'
              : 'Kamera Kasir Dimatikan'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {devices.length > 1 && (
            <select
              aria-label="Pilih perangkat kamera"
              value={selectedDeviceId || activeDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="max-w-[155px] px-2 py-1 rounded-lg bg-zinc-950 border border-white/10 text-[10px] text-zinc-200 focus:outline-none focus:border-amber-400"
            >
              {devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Kamera ${i + 1}`}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setIsMirrored((prev) => !prev)}
            title="Balik Cermin Kamera (Mirror)"
            className={`p-1.5 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer ${
              isMirrored
                ? 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                : 'bg-zinc-800 border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
          </button>

          {fullscreenContainerRef && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title="Layar Penuh Monitor Kasir"
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleCamera}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
              isCameraOn
                ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35'
            }`}
          >
            {isCameraOn ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
            <span>{isCameraOn ? 'Matikan' : 'Nyalakan Kamera'}</span>
          </button>
        </div>
      </div>

      {/* Live Video Viewport */}
      <div className="relative aspect-[4/3] w-full bg-black flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover ${isMirrored ? '-scale-x-100' : ''} ${
            cameraState === 'active' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* Hidden canvas untuk frame decoding jsQR */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Viewfinder Overlay saat Kamera Aktif */}
        {cameraState === 'active' && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
            <div
              className={`relative w-52 h-52 sm:w-56 sm:h-56 rounded-2xl transition-all duration-200 ${
                flashDetected
                  ? 'border-4 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.7)] bg-emerald-400/10'
                  : 'border border-white/25'
              }`}
            >
              <div className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-[3px] border-l-[3px] border-amber-400 rounded-tl-xl" />
              <div className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-[3px] border-r-[3px] border-amber-400 rounded-tr-xl" />
              <div className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-[3px] border-l-[3px] border-amber-400 rounded-bl-xl" />
              <div className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-[3px] border-r-[3px] border-amber-400 rounded-br-xl" />
              <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-pulse" />
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-zinc-200 flex items-center gap-1.5">
                <ScanLine className="w-3 h-3 text-amber-400" />
                <span>Arahkan QR dari HP Member ke kamera</span>
              </span>
              {lastDetectedCode && (
                <span className="px-2 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-[10px] font-mono text-emerald-300 truncate max-w-[160px]">
                  {lastDetectedCode.split('|')[0]}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {cameraState === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-5 text-center">
            <RefreshCw className="w-7 h-7 text-amber-400 animate-spin" />
            <p className="text-xs font-semibold text-zinc-200">Menghubungkan ke kamera webcam kasir...</p>
            <p className="text-[11px] text-zinc-400">Klik <strong>Allow / Izinkan</strong> pada popup browser jika diminta.</p>
          </div>
        )}

        {/* Stopped State */}
        {cameraState === 'stopped' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-400">
              <CameraOff className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-200">Kamera Kasir Nonaktif</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Klik tombol di bawah untuk menyalakan mode kamera stay-on.</p>
            </div>
            <button
              type="button"
              onClick={() => setIsCameraOn(true)}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Aktifkan Kamera Stay-On</span>
            </button>
          </div>
        )}

        {/* Error / No Webcam Fallback */}
        {cameraState === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center bg-zinc-950/95">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-xs font-bold text-rose-200">Kamera Tidak Dapat Dinyalakan</p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Aktifkan Lagi</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
