import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  ShieldAlert,
  Upload,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { speakText } from '../utils/speech';

interface VisionDetection {
  label: string;
  category: 'sign' | 'hazard' | 'traffic';
  severity: 'low' | 'medium' | 'high';
  meaning: string;
  recommendedAction: string;
}

interface VisionAnalysisResult {
  summary: string;
  roadCondition: 'clear' | 'caution' | 'hazardous';
  voiceReadout: string;
  detections: VisionDetection[];
}

export const AIVisionView: React.FC<{ voiceAlertsEnabled: boolean }> = ({ voiceAlertsEnabled }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionAnalysisResult | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState(false);

  const stopCamera = () => {
    setAutoScan(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser. You can upload a road photo below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera permission unavailable: ${err.message}`
          : 'Could not open rear camera. Use photo upload fallback below.'
      );
    }
  };

  const sendImageForAnalysis = async (base64DataUrl: string, mimeType: string) => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/vision/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64DataUrl, mimeType }),
      });
      const data = (await res.json()) as VisionAnalysisResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Vision analysis failed (HTTP ${res.status})`);
      }
      setResult(data);
      if (data.voiceReadout) {
        speakText(data.voiceReadout, voiceAlertsEnabled, 2000);
      }
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Vision analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const captureAndAnalyze = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraActive) return;

    const w = video.videoWidth || 960;
    const h = video.videoHeight || 540;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setPreviewDataUrl(dataUrl);
    await sendImageForAnalysis(dataUrl, 'image/jpeg');
  };

  useEffect(() => {
    if (!autoScan || !cameraActive) return;
    const id = window.setInterval(() => {
      if (!analyzing) {
        captureAndAnalyze();
      }
    }, 6000);
    return () => window.clearInterval(id);
  }, [autoScan, cameraActive, analyzing]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (!url) return;
      setPreviewDataUrl(url);
      sendImageForAnalysis(url, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">AI Road Sign & Hazard Vision</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Multimodal road scan for Indian traffic signs, speed breakers, potholes, and Kerala road hazards.
          </p>
        </div>
      </div>

      {/* Mounted-phone safety disclaimer */}
      <div className="rx-panel rounded-2xl p-3.5 flex items-start gap-3 text-xs sm:text-sm">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-amber-300">Rider Safety Notice: </span>
          <span style={{ color: 'var(--rx-muted)' }}>
            Use AI Vision only when your phone is securely mounted on a handlebar/mirror bracket with an unobstructed forward view, or when safely parked. Never hold your phone while riding.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Camera / Upload Frame */}
        <div className="lg:col-span-7 rx-panel rounded-2xl p-4 space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl rx-surface-2 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && previewDataUrl && (
              <img
                src={previewDataUrl}
                alt="Captured road frame"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            )}
            {!cameraActive && !previewDataUrl && (
              <div className="text-center p-6 space-y-2">
                <Camera className="w-10 h-10 mx-auto" style={{ color: 'var(--rx-accent)' }} />
                <div className="text-sm font-semibold">Rear Camera Ready</div>
                <div className="text-xs max-w-sm" style={{ color: 'var(--rx-muted)' }}>
                  Start live camera feed or upload a road/signboard image to analyze Indian road signs and hazards.
                </div>
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {cameraError && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-3.5 py-2.5 text-xs text-amber-300">
              {cameraError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="min-h-[48px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
              >
                <Video className="w-4 h-4" />
                <span>Start Rear Camera</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={captureAndAnalyze}
                  disabled={analyzing}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2"
                  style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                >
                  <Eye className="w-4 h-4" />
                  <span>{analyzing ? 'Analyzing Frame...' : 'Scan Road Frame'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAutoScan((v) => !v)}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-semibold rx-surface-2"
                >
                  {autoScan ? 'Stop Auto-Scan (6s)' : 'Auto-Scan (6s)'}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-semibold bg-red-600/90 text-white inline-flex items-center gap-2"
                >
                  <VideoOff className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              </>
            )}

            <label className="min-h-[48px] px-4 rounded-xl text-sm font-semibold rx-surface-2 inline-flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload Road Photo</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Structured Detections */}
        <div className="lg:col-span-5 rx-panel rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold font-display">Detection Readout</h2>
            {result?.voiceReadout && (
              <button
                type="button"
                onClick={() => speakText(result.voiceReadout, true, 500)}
                className="min-h-[40px] px-3 rounded-xl rx-surface-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
                <span>Read Aloud</span>
              </button>
            )}
          </div>

          {analysisError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-3 text-sm text-red-300">
              {analysisError}
            </div>
          )}

          {analyzing && (
            <div className="py-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
              Scanning image with RIDER X Vision...
            </div>
          )}

          {!analyzing && !result && !analysisError && (
            <div className="py-8 text-center text-sm space-y-2" style={{ color: 'var(--rx-muted)' }}>
              <p>No frame scanned yet.</p>
              <p className="text-xs">
                Detects Speed Limit, School Zone, Sharp Turn, Speed Breaker, Railway Crossing, Stop, Potholes, Waterlogging, Construction, and Stray Animals.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              <div className="rx-surface-2 rounded-xl p-3 flex items-start gap-2.5">
                {result.roadCondition === 'clear' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      result.roadCondition === 'hazardous' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  />
                )}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--rx-accent)' }}>
                    Condition: {result.roadCondition}
                  </div>
                  <p className="text-sm mt-0.5">{result.summary}</p>
                </div>
              </div>

              {result.detections.length === 0 ? (
                <div className="text-xs rx-surface-2 rounded-xl p-3" style={{ color: 'var(--rx-muted)' }}>
                  No explicit road signs or hazards detected in this frame.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {result.detections.map((d, i) => {
                    const sevColor =
                      d.severity === 'high'
                        ? 'text-red-400 border-red-500/40'
                        : d.severity === 'medium'
                          ? 'text-amber-300 border-amber-500/40'
                          : 'text-emerald-300 border-emerald-500/40';
                    return (
                      <div key={i} className={`rx-surface-2 rounded-xl p-3 border ${sevColor}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold">{d.label}</span>
                          <span className="text-xs font-mono-telemetry">
                            {d.category} · {d.severity}
                          </span>
                        </div>
                        <p className="text-xs mt-1" style={{ color: 'var(--rx-muted)' }}>
                          {d.meaning}
                        </p>
                        <p className="text-xs mt-1.5 font-semibold" style={{ color: 'var(--rx-text)' }}>
                          Action: {d.recommendedAction}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
