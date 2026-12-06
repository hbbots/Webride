import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  Lock,
  Palette,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  AppSettings,
  CameraDatasetMeta,
  CockpitWidgetItem,
  GaugeShape,
  GeoTelemetry,
  NumberFontStyle,
  SpeedoStyle,
  ThemeConfig,
  ThemeMode,
  ThemePreset,
} from '../types/rider';
import { BUILTIN_THEMES } from '../utils/themes';
import { estimateLocalStorageUsageBytes, exportAllDataBundle } from '../services/storage';

export const ThemeStudioView: React.FC<{
  themeConfig: ThemeConfig;
  onUpdateTheme: (next: ThemeConfig) => void;
}> = ({ themeConfig, onUpdateTheme }) => {
  const update = (patch: Partial<ThemeConfig>) => onUpdateTheme({ ...themeConfig, ...patch });
  const updateCustom = (patch: Partial<ThemePreset>) =>
    onUpdateTheme({
      ...themeConfig,
      activeThemeId: 'custom',
      customTheme: { ...themeConfig.customTheme, ...patch },
    });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Theme Studio & Cluster Styling</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          {BUILTIN_THEMES.length} built-in automotive &amp; demon-look themes, Custom Theme Creator, Day/Night/Auto switching, and gauge geometry controls.
        </p>
      </div>

      {/* Mode & Gauge Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="text-sm font-bold font-display">Lighting Mode & Typography</div>
          <div className="flex gap-2">
            {(['night', 'day', 'auto'] as ThemeMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => update({ mode: m })}
                className="flex-1 min-h-[44px] rounded-xl text-sm font-semibold capitalize border"
                style={
                  themeConfig.mode === m
                    ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                    : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                }
              >
                {m}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold pt-1" style={{ color: 'var(--rx-muted)' }}>
            Speedometer Number Font
          </div>
          <div className="flex gap-2">
            {([
              { id: 'orbitron', label: 'Orbitron' },
              { id: 'mono', label: 'JetBrains Mono' },
              { id: 'rajdhani', label: 'Rajdhani' },
            ] as Array<{ id: NumberFontStyle; label: string }>).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => update({ numberFont: f.id })}
                className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold border"
                style={
                  themeConfig.numberFont === f.id
                    ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                    : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                }
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="text-sm font-bold font-display">Gauge Shape & Cluster Style</div>
          <div className="grid grid-cols-4 gap-2">
            {(['arc', 'semicircle', 'ring', 'bar'] as GaugeShape[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => update({ gaugeShape: g })}
                className="min-h-[44px] rounded-xl text-xs font-semibold capitalize border"
                style={
                  themeConfig.gaugeShape === g
                    ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                    : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                }
              >
                {g}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(['cyber', 'sport', 'classic', 'minimal'] as SpeedoStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => update({ speedoStyle: s })}
                className="min-h-[40px] rounded-xl text-xs font-semibold capitalize border"
                style={
                  themeConfig.speedoStyle === s
                    ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                    : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                }
              >
                {s}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--rx-muted)' }}>
                Neon Intensity ({Math.round(themeConfig.neonIntensity * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={themeConfig.neonIntensity}
                onChange={(e) => update({ neonIntensity: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--rx-muted)' }}>
                Animation ({Math.round(themeConfig.animationIntensity * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={themeConfig.animationIntensity}
                onChange={(e) => update({ animationIntensity: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Built-in Themes */}
      <div className="rx-panel rounded-2xl p-4 space-y-3">
        <div className="text-sm font-bold font-display flex items-center gap-2">
          <Palette className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
          <span>{BUILTIN_THEMES.length} Built-In Cockpit Themes</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {BUILTIN_THEMES.map((t) => {
            const active = themeConfig.activeThemeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => update({ activeThemeId: t.id })}
                className="min-h-[68px] rounded-xl p-3 text-left border transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: t.surface,
                  color: t.text,
                  borderColor: active ? t.accent : t.border,
                  boxShadow: active ? `0 0 16px ${t.glow}` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate">{t.name}</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`,
                      boxShadow: `0 0 8px ${t.glow}`,
                    }}
                  />
                </div>
                <div className="text-[11px] mt-1 opacity-75">
                  {t.isLight ? 'Light' : t.id.includes('demon') || t.id.includes('blood') || t.id.includes('hellfire') || t.id.includes('abyssal') ? 'Demon Dark' : 'Dark'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Theme Creator */}
      <div className="rx-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold font-display">Custom Theme Creator</div>
          <button
            type="button"
            onClick={() => update({ activeThemeId: 'custom' })}
            className="min-h-[38px] px-3.5 rounded-xl text-xs font-bold"
            style={
              themeConfig.activeThemeId === 'custom'
                ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                : { backgroundColor: 'var(--rx-surface-2)' }
            }
          >
            {themeConfig.activeThemeId === 'custom' ? 'Custom Active' : 'Activate Custom'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'bg', label: 'Background' },
              { key: 'surface', label: 'Panel Surface' },
              { key: 'text', label: 'Primary Text' },
              { key: 'accent', label: 'Primary Accent' },
              { key: 'accent2', label: 'Secondary Accent' },
            ] as const
          ).map((f) => (
            <label key={f.key} className="rx-surface-2 rounded-xl p-2.5 flex items-center justify-between gap-2">
              <span>{f.label}</span>
              <input
                type="color"
                value={themeConfig.customTheme[f.key]}
                onChange={(e) => updateCustom({ [f.key]: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer bg-transparent"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export const WidgetEditorView: React.FC<{
  widgets: CockpitWidgetItem[];
  onChangeWidgets: (w: CockpitWidgetItem[]) => void;
  onResetWidgets: () => void;
}> = ({ widgets, onChangeWidgets, onResetWidgets }) => {
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...widgets];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeWidgets(next);
  };

  const toggle = (idx: number) => {
    const next = widgets.map((w, i) => (i === idx ? { ...w, visible: !w.visible } : w));
    onChangeWidgets(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Cockpit Widget Layout Editor</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Reorder and show/hide widgets displayed on the Main Dashboard.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetWidgets}
          className="min-h-[44px] px-4 rounded-xl text-sm font-semibold rx-surface-2"
        >
          Reset Default Order
        </button>
      </div>

      <div className="rx-panel rounded-2xl p-4 space-y-2.5">
        {widgets.map((w, idx) => (
          <div
            key={w.id}
            className="rx-surface-2 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-telemetry w-6" style={{ color: 'var(--rx-muted)' }}>
                {idx + 1}.
              </span>
              <span className={`text-sm font-bold ${w.visible ? '' : 'opacity-50 line-through'}`}>
                {w.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                className="min-h-[40px] min-w-[40px] rounded-lg rx-panel flex items-center justify-center disabled:opacity-30"
                aria-label="Move widget up"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === widgets.length - 1}
                className="min-h-[40px] min-w-[40px] rounded-lg rx-panel flex items-center justify-center disabled:opacity-30"
                aria-label="Move widget down"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggle(idx)}
                className="min-h-[40px] px-3 rounded-lg rx-panel flex items-center gap-1.5 text-xs font-semibold"
              >
                {w.visible ? (
                  <>
                    <Eye className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
                    <span>Visible</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4" style={{ color: 'var(--rx-muted)' }} />
                    <span>Hidden</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}> = ({ settings, onUpdateSettings }) => {
  const toggles: Array<{ key: keyof AppSettings; label: string; desc: string }> = [
    {
      key: 'voiceAlertsEnabled',
      label: 'Web Speech Voice Alerts',
      desc: 'Spoken alerts for overspeed, turn guidance, AI Vision, and Kerala cameras.',
    },
    {
      key: 'vibrationAlertsEnabled',
      label: 'Haptic Vibration Alerts',
      desc: 'Vibrate handlebar-mounted phone on overspeed and 200m camera warnings.',
    },
    {
      key: 'wakeLockEnabled',
      label: 'Keep Screen Awake While Riding',
      desc: 'Uses Screen Wake Lock API when supported so TFT cluster stays visible.',
    },
    {
      key: 'showLiveTrafficOnMap',
      label: 'Display Live Traffic Layer on Maps',
      desc: 'Show real-time Google Maps traffic congestion overlay across cockpit & radar maps.',
    },
    {
      key: 'showKeralaCamerasOnMap',
      label: 'Plot Kerala Cameras on Dashboard Map',
      desc: 'Display community Kerala AI camera markers on main cockpit map.',
    },
    {
      key: 'showHazardsOnMap',
      label: 'Plot Road Hazards on Dashboard Map',
      desc: 'Show active community pothole, landslide, and road work markers.',
    },
    {
      key: 'crashGuardEnabled',
      label: 'Opt-In DeviceMotion Crash Guard',
      desc: 'Opens a 15s cancelable SOS confirmation overlay on high-G impacts.',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Cockpit Settings</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Configure speed thresholds, voice & vibration alerts, fuel price baseline, and PWA installation.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="rx-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="rx-surface-2 rounded-xl p-3.5 space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
              Overspeed Warning Limit (km/h)
            </span>
            <input
              type="number"
              min={15}
              max={180}
              value={settings.speedLimitKmh}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 15 && v <= 180) {
                  onUpdateSettings({ speedLimitKmh: v });
                }
              }}
              className="w-full min-h-[44px] rounded-xl px-3 text-base font-mono-telemetry rx-panel"
            />
          </label>

          <label className="rx-surface-2 rounded-xl p-3.5 space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
              Default Petrol Price (₹ / Litre)
            </span>
            <input
              type="number"
              step="0.1"
              min={50}
              max={200}
              value={settings.defaultFuelPriceInr}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) {
                  onUpdateSettings({ defaultFuelPriceInr: v });
                }
              }}
              className="w-full min-h-[44px] rounded-xl px-3 text-base font-mono-telemetry rx-panel"
            />
          </label>
        </div>

        <div className="space-y-2.5">
          {toggles.map((t) => {
            const active =
              t.key === 'showLiveTrafficOnMap'
                ? settings.showLiveTrafficOnMap !== false
                : Boolean(settings[t.key]);
            return (
              <div
                key={t.key}
                className="rx-surface-2 rounded-xl p-3.5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold">{t.label}</div>
                  <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                    {t.desc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ [t.key]: !active })}
                  className="min-h-[42px] px-4 rounded-xl text-xs font-bold shrink-0"
                  style={
                    active
                      ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                      : { backgroundColor: 'var(--rx-surface)', color: 'var(--rx-muted)' }
                  }
                >
                  {active ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const OnboardingAndPrivacyView: React.FC<{
  mode: 'onboarding' | 'privacy';
  telemetry: GeoTelemetry;
  onRequestLocation: () => void;
  onCompleteOnboarding?: () => void;
}> = ({ mode, telemetry, onRequestLocation, onCompleteOnboarding }) => {
  const [camPerm, setCamPerm] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [micPerm, setMicPerm] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  const requestCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      s.getTracks().forEach((t) => t.stop());
      setCamPerm('granted');
    } catch {
      setCamPerm('denied');
    }
  };

  const requestMic = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      setMicPerm('granted');
    } catch {
      setMicPerm('denied');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">
            {mode === 'onboarding' ? 'Cockpit Onboarding & Permissions' : 'Privacy & Sensor Permissions'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Grant GPS, camera, and microphone permissions for live riding telemetry, AI Vision, and Voice Copilot.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">GPS Geolocation</span>
            <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
              {telemetry.status}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--rx-muted)' }}>
            Powers real-time speed estimate, Kerala camera proximity alerts, weather, and trip distance.
          </p>
          <button
            type="button"
            onClick={onRequestLocation}
            className="w-full min-h-[44px] rounded-xl text-xs font-bold"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            Check / Request GPS
          </button>
        </div>

        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Rear Camera</span>
            <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
              {camPerm}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--rx-muted)' }}>
            Used strictly on demand when scanning road signs and hazards in AI Vision.
          </p>
          <button
            type="button"
            onClick={requestCamera}
            className="w-full min-h-[44px] rounded-xl text-xs font-bold rx-surface-2"
          >
            Test Camera Access
          </button>
        </div>

        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Microphone</span>
            <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
              {micPerm}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--rx-muted)' }}>
            Enables hands-free speech commands in Voice AI Copilot.
          </p>
          <button
            type="button"
            onClick={requestMic}
            className="w-full min-h-[44px] rounded-xl text-xs font-bold rx-surface-2"
          >
            Test Microphone Access
          </button>
        </div>
      </div>

      <div className="rx-panel rounded-2xl p-4 sm:p-5 space-y-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2 font-bold">
          <Lock className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
          <span>Data Attribution & Local-First Privacy</span>
        </div>
        <ul className="space-y-1.5 text-xs" style={{ color: 'var(--rx-muted)' }}>
          <li>• Vehicle garage, fuel logs, service tasks, ride history, and contacts stay in your browser storage.</li>
          <li>• Kerala AI camera dataset is a third-party community compilation from github.com/rameshvoltella/KeralaAICameraTracker, not an official MVD feed.</li>
          <li>
            • Interactive maps and live traffic layers use Google Maps Platform and are subject to the{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google Maps End User Terms
            </a>{' '}
            and{' '}
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google Privacy Policy
            </a>
            . Routing, geocoding, POI lookup, and weather use OSM Nominatim, OSRM, Overpass API, and Open-Meteo.
          </li>
          <li>• Camera frames & voice queries are sent to the Gemini API only when you initiate a scan or command.</li>
        </ul>
      </div>

      {mode === 'onboarding' && onCompleteOnboarding && (
        <button
          type="button"
          onClick={onCompleteOnboarding}
          className="min-h-[52px] px-6 rounded-xl text-sm font-bold inline-flex items-center gap-2"
          style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Launch RIDER X Cockpit</span>
        </button>
      )}
    </div>
  );
};

export const StorageManagementView: React.FC<{
  cameraMeta: CameraDatasetMeta | null;
  onRefreshCameras: () => void;
  onClearCameraCache: () => void;
  onClearRides: () => void;
  onResetAll: () => void;
}> = ({ cameraMeta, onRefreshCameras, onClearCameraCache, onClearRides, onResetAll }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const usage = estimateLocalStorageUsageBytes();
  const totalBytes = Object.values(usage).reduce((a, b) => a + b, 0);

  const handleExportAll = () => {
    const bundle = exportAllDataBundle();
    const blob = new Blob([bundle], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riderx-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Data & Storage Management</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Inspect offline IndexedDB camera cache & localStorage usage, export backups, or reset app data.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAll}
          className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2"
          style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
        >
          <Download className="w-4 h-4" />
          <span>Export Full JSON Backup</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold font-display">
            <Database className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
            <span>Offline Kerala Camera Cache (IndexedDB)</span>
          </div>
          <div className="text-xs font-mono-telemetry space-y-1" style={{ color: 'var(--rx-muted)' }}>
            <div>Valid Records: {cameraMeta?.validCount ?? 0}</div>
            <div>
              Last Sync:{' '}
              {cameraMeta?.lastSyncedAt
                ? new Date(cameraMeta.lastSyncedAt).toLocaleString('en-IN')
                : 'Not cached'}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onRefreshCameras}
              className="min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 rx-surface-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Now</span>
            </button>
            <button
              type="button"
              onClick={onClearCameraCache}
              className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold rx-surface-2 text-amber-300"
            >
              Clear Camera Cache
            </button>
          </div>
        </div>

        <div className="rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold font-display">
              <Sliders className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
              <span>Local Storage Breakdown</span>
            </div>
            <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
              {(totalBytes / 1024).toFixed(1)} KB total
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
            {Object.entries(usage).map(([k, bytes]) => (
              <div key={k} className="flex justify-between rx-surface-2 rounded-lg px-2.5 py-1.5">
                <span className="truncate">{k}</span>
                <span>{bytes} B</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rx-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Shield className="w-4 h-4 text-red-400" />
          <span>Selective Cleanup & Factory Reset</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onClearRides}
            className="min-h-[42px] px-4 rounded-xl text-xs font-semibold rx-surface-2 text-amber-300"
          >
            Clear Ride History
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl text-xs font-bold bg-red-600/80 text-white inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset All App Data</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="min-h-[42px] px-4 rounded-xl text-xs font-bold bg-red-600 text-white"
            >
              Confirm Factory Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
