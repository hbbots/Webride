import React, { useState } from 'react';
import {
  Activity,
  Music,
  Pause,
  PhoneCall,
  Play,
  Plus,
  Share2,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { EmergencyContact, GeoTelemetry } from '../types/rider';

interface EmergencyViewProps {
  telemetry: GeoTelemetry;
  contacts: EmergencyContact[];
  onAddContact: (c: Omit<EmergencyContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  crashGuardEnabled: boolean;
  onToggleCrashGuard: () => void;
  onTestCrashAlert: () => void;
}

export const EmergencyView: React.FC<EmergencyViewProps> = ({
  telemetry,
  contacts,
  onAddContact,
  onDeleteContact,
  crashGuardEnabled,
  onToggleCrashGuard,
  onTestCrashAlert,
}) => {
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const handleShareLocation = async () => {
    const coordsText =
      telemetry.lat !== null && telemetry.lng !== null
        ? `RIDER X Live Location: https://maps.google.com/?q=${telemetry.lat.toFixed(6)},${telemetry.lng.toFixed(6)} (Accuracy ±${telemetry.accuracyM ?? '?'}m)`
        : 'RIDER X: GPS coordinates not locked yet. Please wait for GPS fix.';

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'RIDER X Live GPS Coordinates',
          text: coordsText,
        });
        setShareMsg('Location shared.');
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(coordsText);
      setShareMsg('GPS coordinates copied to clipboard.');
    } catch {
      setShareMsg(coordsText);
    }
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onAddContact({
      name: name.trim(),
      relation: relation.trim() || 'Emergency Contact',
      phone: phone.trim(),
      isQuickDial: true,
    });
    setName('');
    setRelation('');
    setPhone('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Emergency SOS & Crash Guard</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          1-tap India emergency numbers, live GPS coordinate sharing, and opt-in impact confirmation guard.
        </p>
      </div>

      {/* 1-Tap Official India Helplines */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <a
          href="tel:112"
          className="min-h-[64px] rounded-2xl bg-red-600 hover:bg-red-500 text-white p-4 flex items-center justify-between font-bold transition-colors"
        >
          <div>
            <div className="text-xs opacity-90">National Emergency</div>
            <div className="text-xl font-display">Dial 112</div>
          </div>
          <PhoneCall className="w-6 h-6" />
        </a>

        <a
          href="tel:108"
          className="min-h-[64px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 p-4 flex items-center justify-between font-bold transition-colors"
        >
          <div>
            <div className="text-xs opacity-90">Ambulance / Medical</div>
            <div className="text-xl font-display">Dial 108</div>
          </div>
          <PhoneCall className="w-6 h-6" />
        </a>

        <button
          type="button"
          onClick={handleShareLocation}
          className="min-h-[64px] rx-panel rounded-2xl p-4 flex items-center justify-between font-bold text-left"
        >
          <div>
            <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
              {telemetry.lat !== null && telemetry.lng !== null
                ? `${telemetry.lat.toFixed(4)}, ${telemetry.lng.toFixed(4)}`
                : 'GPS Waiting'}
            </div>
            <div className="text-base font-display" style={{ color: 'var(--rx-accent)' }}>
              Share Live Coordinates
            </div>
          </div>
          <Share2 className="w-5 h-5" style={{ color: 'var(--rx-accent)' }} />
        </button>
      </div>

      {shareMsg && (
        <div className="rx-panel rounded-xl px-4 py-2.5 text-xs" style={{ color: 'var(--rx-accent)' }}>
          {shareMsg}
        </div>
      )}

      {/* Opt-In Crash Guard */}
      <div className="rx-panel rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Activity className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold font-display">DeviceMotion Crash-Impact Guard (Opt-In)</h2>
              <p className="text-xs max-w-2xl" style={{ color: 'var(--rx-muted)' }}>
                Monitors high-G accelerometer impacts when enabled and opens a 15-second cancelable confirmation alert. Never places calls silently or automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTestCrashAlert}
              className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold rx-surface-2"
            >
              Test 15s Alert
            </button>
            <button
              type="button"
              onClick={onToggleCrashGuard}
              className="min-h-[44px] px-4 rounded-xl text-sm font-bold"
              style={
                crashGuardEnabled
                  ? { backgroundColor: '#10b981', color: '#050810' }
                  : { backgroundColor: 'var(--rx-surface-2)', color: 'var(--rx-text)' }
              }
            >
              {crashGuardEnabled ? 'Guard Active' : 'Enable Guard'}
            </button>
          </div>
        </div>
      </div>

      {/* Contacts Manager */}
      <div className="rx-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-bold font-display">Emergency & Quick-Dial Contacts</h2>

        <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contact Name"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
            required
          />
          <input
            type="text"
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Relation (e.g. Family, Mechanic)"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            required
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Plus className="w-4 h-4" />
            <span>Add Contact</span>
          </button>
        </form>

        <div className="space-y-2">
          {contacts.map((c) => (
            <div key={c.id} className="rx-surface-2 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">{c.name}</div>
                <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                  {c.relation} · {c.phone}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${c.phone}`}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
                <button
                  type="button"
                  onClick={() => onDeleteContact(c.id)}
                  className="min-h-[40px] min-w-[40px] rounded-xl rx-panel flex items-center justify-center text-red-400"
                  aria-label="Delete contact"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  url: string;
}

export interface MediaControllerState {
  tracks: MediaTrack[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number;
  ambientActive: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onVolumeChange: (v: number) => void;
  onUploadTracks: (files: FileList) => void;
  onSelectTrack: (idx: number) => void;
  onToggleAmbient: () => void;
}

export const MediaControlsView: React.FC<{ media: MediaControllerState }> = ({ media }) => {
  const current = media.tracks[media.currentIndex];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Cockpit Audio & Media Player</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Load local MP3/M4A/WAV audio tracks from your device or play synthesized ambient highway focus sound, synced with your cockpit bottom bar & MediaSession controls.
        </p>
      </div>

      <div className="rx-panel rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--rx-surface-2)' }}
            >
              <Music className="w-7 h-7" style={{ color: 'var(--rx-accent)' }} />
            </div>
            <div>
              <div className="text-lg font-bold font-display">
                {current ? current.title : media.ambientActive ? 'Highway Focus Tone (Web Audio)' : 'No Audio Loaded'}
              </div>
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                {current ? current.artist : 'Load audio files from your device or toggle ambient tone'}
              </div>
            </div>
          </div>

          <label
            className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Upload className="w-4 h-4" />
            <span>Add Local Audio Files</span>
            <input
              type="file"
              accept="audio/*"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  media.onUploadTracks(e.target.files);
                }
              }}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t" style={{ borderColor: 'var(--rx-border)' }}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={media.onPrev}
              className="min-h-[48px] min-w-[48px] rounded-xl rx-surface-2 flex items-center justify-center"
              aria-label="Previous track"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={media.onTogglePlay}
              className="min-h-[52px] px-6 rounded-xl font-bold inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
            >
              {media.isPlaying || media.ambientActive ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{media.isPlaying || media.ambientActive ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={media.onNext}
              className="min-h-[48px] min-w-[48px] rounded-xl rx-surface-2 flex items-center justify-center"
              aria-label="Next track"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={media.onToggleAmbient}
              className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold rx-surface-2"
            >
              {media.ambientActive ? 'Stop Focus Tone' : 'Play Focus Tone'}
            </button>
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4" style={{ color: 'var(--rx-muted)' }} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={media.volume}
                onChange={(e) => media.onVolumeChange(Number(e.target.value))}
                aria-label="Audio volume"
                className="w-28 accent-cyan-400"
              />
            </div>
          </div>
        </div>

        {media.tracks.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--rx-border)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
              Loaded Queue ({media.tracks.length})
            </div>
            {media.tracks.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => media.onSelectTrack(idx)}
                className="w-full text-left rx-surface-2 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-sm border"
                style={
                  idx === media.currentIndex
                    ? { borderColor: 'var(--rx-accent)' }
                    : { borderColor: 'transparent' }
                }
              >
                <span className="font-semibold truncate">{t.title}</span>
                <span className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                  {idx === media.currentIndex && media.isPlaying ? 'Playing' : 'Ready'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
