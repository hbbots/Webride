import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Navigation,
  Play,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { ActiveTripState } from '../hooks/useGeolocation';
import { GeoTelemetry, SpeedSample, ThemeConfig } from '../types/rider';
import { formatDuration, headingToCardinal } from '../utils/geo';

interface SpeedometerGaugeProps {
  telemetry: GeoTelemetry;
  speedHistory: SpeedSample[];
  sessionMaxSpeed: number;
  speedLimitKmh: number;
  themeConfig: ThemeConfig;
  trip: ActiveTripState;
  onStartTrip: () => void;
  onStopTrip: () => void;
  onChangeSpeedLimit: (limit: number) => void;
  compact?: boolean;
}

const PRESET_LIMITS = [30, 40, 50, 60, 70, 80, 90, 100];

export const SpeedometerGauge: React.FC<SpeedometerGaugeProps> = ({
  telemetry,
  speedHistory,
  sessionMaxSpeed,
  speedLimitKmh,
  themeConfig,
  trip,
  onStartTrip,
  onStopTrip,
  onChangeSpeedLimit,
  compact = false,
}) => {
  const [nowClock, setNowClock] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const [customLimit, setCustomLimit] = useState(String(speedLimitKmh));

  useEffect(() => {
    setCustomLimit(String(speedLimitKmh));
  }, [speedLimitKmh]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowClock(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const hasGpsLock = telemetry.status === 'locked' && telemetry.speedKmh !== null;
  const speed = hasGpsLock ? Math.round(telemetry.speedKmh!) : 0;
  const maxGaugeScale = Math.max(120, speedLimitKmh + 40);
  const ratio = hasGpsLock ? Math.min(1, Math.max(0, speed / maxGaugeScale)) : 0;

  let zoneStatus: 'nominal' | 'approaching' | 'overspeed' = 'nominal';
  let zoneLabel = 'Within Limit';
  let zoneColor = '#10b981';

  if (hasGpsLock) {
    if (speed > speedLimitKmh) {
      zoneStatus = 'overspeed';
      zoneLabel = `Overspeed (${speedLimitKmh} km/h limit)`;
      zoneColor = '#ef4444';
    } else if (speed >= speedLimitKmh * 0.85) {
      zoneStatus = 'approaching';
      zoneLabel = 'Approaching Limit';
      zoneColor = '#f59e0b';
    }
  } else {
    zoneLabel =
      telemetry.status === 'denied'
        ? 'GPS Permission Needed'
        : telemetry.status === 'unavailable'
          ? 'GPS Unavailable'
          : 'Acquiring GPS';
    zoneColor = 'var(--rx-accent)';
  }

  const numberFontClass =
    themeConfig.numberFont === 'orbitron'
      ? 'font-display'
      : themeConfig.numberFont === 'mono'
        ? 'font-mono-telemetry'
        : 'font-sans';

  const strokeActiveColor =
    zoneStatus === 'overspeed'
      ? '#ef4444'
      : zoneStatus === 'approaching'
        ? '#f59e0b'
        : 'var(--rx-accent)';

  const renderGaugeVisual = () => {
    if (themeConfig.gaugeShape === 'bar') {
      const segments = 24;
      const activeSegments = Math.round(ratio * segments);
      return (
        <div className="w-full max-w-md mx-auto py-4">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div
                className={`text-6xl sm:text-7xl font-bold leading-none tabular-nums ${numberFontClass}`}
                style={{ color: zoneStatus === 'overspeed' ? '#ef4444' : 'var(--rx-text)' }}
              >
                {hasGpsLock ? speed : '--'}
              </div>
              <div className="text-xs mt-1.5" style={{ color: 'var(--rx-muted)' }}>
                km/h · GPS Speed Estimate (uncalibrated)
              </div>
            </div>
            <div className="text-right font-mono-telemetry text-xs" style={{ color: 'var(--rx-muted)' }}>
              <div>LIMIT {speedLimitKmh}</div>
              <div>MAX {Math.round(sessionMaxSpeed)}</div>
            </div>
          </div>
          <div className="grid grid-cols-24 gap-1 h-10 items-end">
            {Array.from({ length: segments }).map((_, idx) => {
              const segPct = (idx + 1) / segments;
              const lit = hasGpsLock && idx < activeSegments;
              const segColor =
                segPct > speedLimitKmh / maxGaugeScale
                  ? '#ef4444'
                  : segPct > (speedLimitKmh * 0.85) / maxGaugeScale
                    ? '#f59e0b'
                    : 'var(--rx-accent)';
              return (
                <div
                  key={idx}
                  className="rounded-sm transition-all duration-150"
                  style={{
                    height: `${45 + idx * 2.2}%`,
                    backgroundColor: lit ? segColor : 'var(--rx-surface-2)',
                    opacity: lit ? 1 : 0.45,
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    }

    if (themeConfig.gaugeShape === 'semicircle') {
      const r = 110;
      const circ = Math.PI * r;
      const dashOffset = circ * (1 - ratio);
      return (
        <div className="relative flex flex-col items-center justify-center">
          <svg viewBox="0 0 280 165" className={compact ? 'w-60 h-36' : 'w-72 h-44'}>
            <path
              d="M 30 140 A 110 110 0 0 1 250 140"
              fill="none"
              stroke="var(--rx-surface-2)"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              d="M 30 140 A 110 110 0 0 1 250 140"
              fill="none"
              stroke={strokeActiveColor}
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 180ms ease-out, stroke 180ms ease' }}
            />
          </svg>
          <div className="absolute bottom-3 flex flex-col items-center">
            <span
              className={`text-5xl sm:text-6xl font-bold leading-none tabular-nums ${numberFontClass}`}
              style={{ color: zoneStatus === 'overspeed' ? '#ef4444' : 'var(--rx-text)' }}
            >
              {hasGpsLock ? speed : '--'}
            </span>
            <span className="text-xs mt-1 font-medium" style={{ color: 'var(--rx-muted)' }}>
              km/h · GPS Estimate
            </span>
          </div>
        </div>
      );
    }

    if (themeConfig.gaugeShape === 'ring') {
      const r = 104;
      const circ = 2 * Math.PI * r;
      const dashOffset = circ * (1 - ratio);
      return (
        <div className="relative flex items-center justify-center">
          <svg viewBox="0 0 250 250" className={compact ? 'w-48 h-48' : 'w-60 h-60'}>
            <circle cx="125" cy="125" r={r} fill="none" stroke="var(--rx-surface-2)" strokeWidth="16" />
            <circle
              cx="125"
              cy="125"
              r={r}
              fill="none"
              stroke={strokeActiveColor}
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 125 125)"
              style={{ transition: 'stroke-dashoffset 180ms ease-out, stroke 180ms ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className={`text-5xl sm:text-6xl font-bold leading-none tabular-nums ${numberFontClass}`}
              style={{ color: zoneStatus === 'overspeed' ? '#ef4444' : 'var(--rx-text)' }}
            >
              {hasGpsLock ? speed : '--'}
            </span>
            <span className="text-xs mt-1.5" style={{ color: 'var(--rx-muted)' }}>
              km/h · GPS Estimate
            </span>
          </div>
        </div>
      );
    }

    // Default 'arc' (240 deg cockpit cluster arc)
    const r = 106;
    const totalArc = (240 / 360) * 2 * Math.PI * r;
    const fullCirc = 2 * Math.PI * r;
    const activeLen = totalArc * ratio;
    const limitRatio = Math.min(1, speedLimitKmh / maxGaugeScale);
    const limitAngleDeg = 150 + limitRatio * 240;
    const limitRad = (limitAngleDeg * Math.PI) / 180;
    const lx1 = 125 + (r - 12) * Math.cos(limitRad);
    const ly1 = 125 + (r - 12) * Math.sin(limitRad);
    const lx2 = 125 + (r + 12) * Math.cos(limitRad);
    const ly2 = 125 + (r + 12) * Math.sin(limitRad);

    return (
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 250 230" className={compact ? 'w-52 h-48' : 'w-64 h-60'}>
          <circle
            cx="125"
            cy="125"
            r={r}
            fill="none"
            stroke="var(--rx-surface-2)"
            strokeWidth={themeConfig.speedoStyle === 'minimal' ? 10 : 18}
            strokeLinecap="round"
            strokeDasharray={`${totalArc} ${fullCirc}`}
            transform="rotate(150 125 125)"
          />
          <circle
            cx="125"
            cy="125"
            r={r}
            fill="none"
            stroke={strokeActiveColor}
            strokeWidth={themeConfig.speedoStyle === 'minimal' ? 10 : 18}
            strokeLinecap="round"
            strokeDasharray={`${activeLen} ${fullCirc}`}
            transform="rotate(150 125 125)"
            style={{ transition: 'stroke-dasharray 180ms ease-out, stroke 180ms ease' }}
          />
          {themeConfig.speedoStyle !== 'minimal' && (
            <line
              x1={lx1}
              y1={ly1}
              x2={lx2}
              y2={ly2}
              stroke="#ef4444"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pt-2">
          <span
            className={`text-5xl sm:text-6xl font-bold leading-none tabular-nums ${numberFontClass}`}
            style={{ color: zoneStatus === 'overspeed' ? '#ef4444' : 'var(--rx-text)' }}
          >
            {hasGpsLock ? speed : '--'}
          </span>
          <span className="text-xs mt-1.5 font-medium" style={{ color: 'var(--rx-muted)' }}>
            km/h · GPS Estimate
          </span>
          <span className="text-[11px] mt-0.5 font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
            Limit {speedLimitKmh} km/h
          </span>
        </div>
      </div>
    );
  };

  // Speed sparkline SVG
  const sparkPoints = (() => {
    if (speedHistory.length < 2) return '';
    const maxV = Math.max(speedLimitKmh, ...speedHistory.map((s) => s.speedKmh), 40);
    return speedHistory
      .map((s, i) => {
        const x = (i / (speedHistory.length - 1)) * 220;
        const y = 44 - (s.speedKmh / maxV) * 38;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  return (
    <div className="rx-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium">
          {zoneStatus === 'overspeed' ? (
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: zoneColor }} />
          )}
          <span style={{ color: zoneColor }}>{zoneLabel}</span>
          <span aria-hidden="true" style={{ color: 'var(--rx-muted)' }}>
            ·
          </span>
          <span className="font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
            {nowClock}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
          <span className="inline-flex items-center gap-1">
            <Compass className="w-3.5 h-3.5" />
            {headingToCardinal(telemetry.headingDeg)}
            {telemetry.headingDeg !== null ? ` ${telemetry.headingDeg}°` : ''}
          </span>
          <span>
            {telemetry.accuracyM !== null ? `±${telemetry.accuracyM}m` : 'No GPS Fix'}
          </span>
        </div>
      </div>

      {renderGaugeVisual()}

      <div className="text-[11px] text-center" style={{ color: 'var(--rx-muted)' }}>
        GPS speed is an estimate derived from browser location updates, not a calibrated vehicle speedometer.
      </div>

      {/* Telemetry Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--rx-border)' }}>
        <div className="rx-surface-2 rounded-xl px-3 py-2">
          <div className="text-[11px]" style={{ color: 'var(--rx-muted)' }}>
            Trip Distance
          </div>
          <div className="text-base font-bold font-mono-telemetry">
            {trip.distanceKm.toFixed(2)} km
          </div>
        </div>
        <div className="rx-surface-2 rounded-xl px-3 py-2">
          <div className="text-[11px]" style={{ color: 'var(--rx-muted)' }}>
            Duration
          </div>
          <div className="text-base font-bold font-mono-telemetry">
            {formatDuration(trip.durationSec)}
          </div>
        </div>
        <div className="rx-surface-2 rounded-xl px-3 py-2">
          <div className="text-[11px]" style={{ color: 'var(--rx-muted)' }}>
            Max Speed
          </div>
          <div className="text-base font-bold font-mono-telemetry">
            {Math.round(trip.recording ? trip.maxSpeedKmh : sessionMaxSpeed)} km/h
          </div>
        </div>
        <div className="rx-surface-2 rounded-xl px-3 py-2">
          <div className="text-[11px]" style={{ color: 'var(--rx-muted)' }}>
            Avg Speed
          </div>
          <div className="text-base font-bold font-mono-telemetry">
            {Math.round(trip.avgSpeedKmh)} km/h
          </div>
        </div>
      </div>

      {/* Speed History Sparkline */}
      {!compact && (
        <div className="rx-surface-2 rounded-xl p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span style={{ color: 'var(--rx-muted)' }}>Live Speed History</span>
            <span className="font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
              {speedHistory.length} samples
            </span>
          </div>
          {speedHistory.length >= 2 ? (
            <svg viewBox="0 0 220 48" className="w-full h-12 overflow-visible">
              <polyline
                fill="none"
                stroke="var(--rx-accent)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            </svg>
          ) : (
            <div className="h-12 flex items-center justify-center text-xs" style={{ color: 'var(--rx-muted)' }}>
              Waiting for live GPS speed samples
            </div>
          )}
        </div>
      )}

      {/* Trip Recording + Overspeed Preset Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {!trip.recording ? (
          <button
            type="button"
            onClick={onStartTrip}
            className="min-h-[48px] flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Play className="w-4 h-4" />
            <span>Start Trip Recording</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStopTrip}
            className="min-h-[48px] flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold bg-red-600 text-white whitespace-nowrap transition-transform active:scale-[0.98]"
          >
            <Square className="w-4 h-4" />
            <span>Stop & Save Trip</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
          <Navigation className="w-4 h-4 shrink-0" style={{ color: 'var(--rx-muted)' }} />
          <select
            aria-label="Overspeed Limit Preset"
            value={PRESET_LIMITS.includes(speedLimitKmh) ? speedLimitKmh : 'custom'}
            onChange={(e) => {
              const v = e.target.value;
              if (v !== 'custom') onChangeSpeedLimit(Number(v));
            }}
            className="min-h-[44px] rounded-xl px-3 py-2 text-xs font-mono-telemetry rx-surface-2"
          >
            {PRESET_LIMITS.map((l) => (
              <option key={l} value={l}>
                Limit {l} km/h
              </option>
            ))}
            {!PRESET_LIMITS.includes(speedLimitKmh) && (
              <option value="custom">Custom ({speedLimitKmh})</option>
            )}
          </select>
          {!compact && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(customLimit);
                if (Number.isFinite(parsed) && parsed >= 15 && parsed <= 180) {
                  onChangeSpeedLimit(Math.round(parsed));
                }
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                min={15}
                max={180}
                value={customLimit}
                onChange={(e) => setCustomLimit(e.target.value)}
                aria-label="Custom speed limit km/h"
                className="w-16 min-h-[44px] rounded-xl px-2.5 text-xs font-mono-telemetry rx-surface-2"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl px-3 text-xs font-semibold rx-surface-2"
              >
                Set
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
