import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2 } from 'lucide-react';
import {
  EmergencyContact,
  GeoTelemetry,
  KeralaCamera,
  NearbyServiceCategory,
  Vehicle,
  WeatherSnapshot,
} from '../types/rider';
import { formatDistance } from '../utils/geo';
import { speakText } from '../utils/speech';

export interface CopilotActionPayload {
  intent:
    | 'navigate'
    | 'find_service'
    | 'check_speed'
    | 'check_distance'
    | 'check_weather'
    | 'start_trip'
    | 'stop_trip'
    | 'show_cameras'
    | 'switch_theme_mode'
    | 'quick_dial'
    | 'general_info';
  reply: string;
  destinationQuery?: string;
  serviceCategory?: NearbyServiceCategory;
  themeMode?: 'day' | 'night' | 'auto';
  contactQuery?: string;
}

interface VoiceCopilotViewProps {
  telemetry: GeoTelemetry;
  activeDestinationName?: string;
  distanceRemainingKm?: number;
  etaMinutes?: number;
  weather: WeatherSnapshot | null;
  nearestCamera: { camera: KeralaCamera; distanceKm: number } | null;
  activeVehicle: Vehicle | null;
  isRecordingTrip: boolean;
  isNightMode: boolean;
  contacts: EmergencyContact[];
  voiceAlertsEnabled: boolean;
  onExecuteCopilotAction: (action: CopilotActionPayload) => void;
}

interface CopilotTurn {
  id: string;
  role: 'rider' | 'copilot';
  text: string;
  intent?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SUGGESTED_COMMANDS = [
  'Navigate to Edappally',
  'Find nearest petrol pump',
  'What is my current speed?',
  'Check weather advisory',
  'Start trip recording',
  'Show Kerala cameras',
  'Switch to day mode',
];

export const VoiceCopilotView: React.FC<VoiceCopilotViewProps> = ({
  telemetry,
  activeDestinationName,
  distanceRemainingKm,
  etaMinutes,
  weather,
  nearestCamera,
  activeVehicle,
  isRecordingTrip,
  isNightMode,
  contacts,
  voiceAlertsEnabled,
  onExecuteCopilotAction,
}) => {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<CopilotTurn[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const submitCommand = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query || loading) return;

    setTurns((prev) => [...prev, { id: `u_${Date.now()}`, role: 'rider', text: query }]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          context: {
            hasGps: telemetry.status === 'locked',
            speedKmh: telemetry.speedKmh !== null ? Math.round(telemetry.speedKmh) : null,
            gpsAccuracyM: telemetry.accuracyM,
            activeRouteDestination: activeDestinationName ?? null,
            distanceRemainingKm: distanceRemainingKm ?? null,
            etaMinutes: etaMinutes ?? null,
            weatherSummary: weather
              ? `${weather.temperatureC}°C, ${weather.conditionText}, rain chance ${weather.rainProbabilityPct}%, wind ${weather.windSpeedKmh} km/h (${weather.locationLabel})`
              : 'Weather not fetched yet',
            nearestCameraSummary: nearestCamera
              ? `${nearestCamera.camera.location} (${nearestCamera.camera.category}) at ${formatDistance(nearestCamera.distanceKm)}`
              : 'No camera distance available',
            activeVehicleName: activeVehicle?.name ?? 'Two-Wheeler',
            isRecordingTrip,
            isNightMode,
            contacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
          },
        }),
      });

      const data = (await res.json()) as CopilotActionPayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Copilot request failed (HTTP ${res.status})`);
      }

      setTurns((prev) => [
        ...prev,
        { id: `c_${Date.now()}`, role: 'copilot', text: data.reply, intent: data.intent },
      ]);
      speakText(data.reply, voiceAlertsEnabled, 500);
      onExecuteCopilotAction(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copilot error.');
    } finally {
      setLoading(false);
    }
  };

  const toggleListening = () => {
    if (!speechSupported) {
      setError('Speech Recognition is not supported in this browser. Use text input below.');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setError(null);
    const Ctor = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      }
    ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript;
      if (transcript) {
        submitCommand(transcript);
      }
    };
    rec.onerror = (ev) => {
      setError(`Microphone recognition error: ${ev.error}`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Hands-Free Voice AI Copilot</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Speak or type riding commands to navigate, check speed/weather, locate fuel, control trip recording, or switch cockpit modes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 rx-panel rounded-2xl p-5 space-y-4">
          <button
            type="button"
            onClick={toggleListening}
            className="w-full min-h-[64px] rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition-transform active:scale-[0.98]"
            style={
              listening
                ? { backgroundColor: '#ef4444', color: '#ffffff' }
                : { backgroundColor: 'var(--rx-accent)', color: '#050810' }
            }
          >
            {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            <span>{listening ? 'Listening... Tap to Stop' : 'Tap to Speak Command'}</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCommand(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Or type a riding command..."
              className="flex-1 min-h-[48px] rounded-xl px-3.5 text-sm rx-surface-2 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center rx-surface-2"
              aria-label="Send command"
            >
              <Send className="w-5 h-5" style={{ color: 'var(--rx-accent)' }} />
            </button>
          </form>

          <div className="space-y-2">
            <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
              Quick Voice / Tap Commands
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => submitCommand(cmd)}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold rx-surface-2 text-left"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rx-panel rounded-2xl p-4 sm:p-5 space-y-3 min-h-[340px] flex flex-col">
          <div className="text-sm font-bold font-display">Copilot Transcript</div>

          {error && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-3.5 py-2.5 text-xs text-amber-300">
              {error}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[400px] pr-1">
            {turns.length === 0 ? (
              <div className="py-12 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
                No commands issued yet. Tap Speak or choose a quick command on the left.
              </div>
            ) : (
              turns.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-xl p-3.5 text-sm ${
                    t.role === 'rider' ? 'rx-surface-2 ml-8' : 'border mr-8'
                  }`}
                  style={t.role === 'copilot' ? { borderColor: 'var(--rx-accent)' } : undefined}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1" style={{ color: 'var(--rx-muted)' }}>
                    <span>{t.role === 'rider' ? 'Rider' : 'RIDER X Copilot'}</span>
                    {t.role === 'copilot' && (
                      <button
                        type="button"
                        onClick={() => speakText(t.text, true, 300)}
                        className="inline-flex items-center gap-1"
                        style={{ color: 'var(--rx-accent)' }}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Speak</span>
                      </button>
                    )}
                  </div>
                  <div>{t.text}</div>
                </div>
              ))
            )}
            {loading && (
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                Processing riding command...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
