import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CloudRain,
  Eye,
  Plus,
  RefreshCw,
  Thermometer,
  Trash2,
  Wind,
} from 'lucide-react';
import { LiveCockpitMap } from '../components/LiveCockpitMap';
import {
  GeoTelemetry,
  HazardCategory,
  HazardReport,
  KeralaCamera,
  WeatherSnapshot,
} from '../types/rider';
import { KERALA_DISTRICTS, KOCHI_PREVIEW_COORDS } from '../utils/geo';
import { describeWeatherCode } from '../services/navigation';

const HAZARD_CATEGORIES: HazardCategory[] = [
  'Pothole',
  'Waterlogging',
  'Landslide',
  'Accident',
  'Police Check',
  'Road Construction',
  'Traffic Jam',
  'Bad Road',
];

export const WeatherView: React.FC<{
  weather: WeatherSnapshot | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}> = ({ weather, loading, error, onRefresh }) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Live Riding Weather</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            {weather
              ? `${weather.locationLabel} · Updated ${new Date(weather.fetchedAt).toLocaleTimeString('en-IN')}`
              : 'Powered by Open-Meteo real-time forecast'}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2"
          style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Updating...' : 'Refresh Weather'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-sm text-amber-300">
          {error}
        </div>
      )}

      {!weather ? (
        <div className="rx-panel rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
          {loading ? 'Fetching Open-Meteo forecast...' : 'Weather data unavailable.'}
        </div>
      ) : (
        <>
          <div className="rx-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--rx-accent)' }}>
                  {weather.isPreviewFallback ? 'Kochi Fallback Preview (Acquiring GPS)' : 'Live GPS Weather'}
                </div>
                <div className="text-4xl sm:text-5xl font-bold font-display mt-1 tabular-nums">
                  {Math.round(weather.temperatureC)}°C
                </div>
                <div className="text-sm mt-1" style={{ color: 'var(--rx-muted)' }}>
                  {weather.conditionText} · Feels like {Math.round(weather.apparentTempC)}°C
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 max-w-xl">
                <div className="rx-surface-2 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--rx-muted)' }}>
                    <CloudRain className="w-3.5 h-3.5" />
                    <span>Rain Chance</span>
                  </div>
                  <div className="text-lg font-bold font-mono-telemetry mt-1">
                    {weather.rainProbabilityPct}%
                  </div>
                </div>
                <div className="rx-surface-2 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--rx-muted)' }}>
                    <Wind className="w-3.5 h-3.5" />
                    <span>Wind Speed</span>
                  </div>
                  <div className="text-lg font-bold font-mono-telemetry mt-1">
                    {Math.round(weather.windSpeedKmh)} km/h
                  </div>
                </div>
                <div className="rx-surface-2 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--rx-muted)' }}>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visibility</span>
                  </div>
                  <div className="text-lg font-bold font-mono-telemetry mt-1">
                    {weather.visibilityKm !== null ? `${weather.visibilityKm} km` : '--'}
                  </div>
                </div>
                <div className="rx-surface-2 rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--rx-muted)' }}>
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>Precipitation</span>
                  </div>
                  <div className="text-lg font-bold font-mono-telemetry mt-1">
                    {weather.precipitationMm.toFixed(1)} mm
                  </div>
                </div>
              </div>
            </div>

            <div className="rx-surface-2 rounded-xl p-3.5 text-sm">
              <span className="font-bold" style={{ color: 'var(--rx-accent)' }}>
                Riding Advisory:{' '}
              </span>
              <span>{weather.advisory}</span>
            </div>
          </div>

          {/* 24-Hour Hourly Forecast */}
          <div className="rx-panel rounded-2xl p-4 space-y-3">
            <h2 className="text-base font-bold font-display">24-Hour Hourly Forecast</h2>
            <div className="flex gap-2.5 overflow-x-auto pb-2">
              {weather.hourly.map((h) => (
                <div
                  key={h.time}
                  className="rx-surface-2 rounded-xl px-3.5 py-2.5 min-w-[96px] shrink-0 text-center"
                >
                  <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                    {h.time.slice(11, 16)}
                  </div>
                  <div className="text-base font-bold font-mono-telemetry mt-1">
                    {Math.round(h.tempC)}°C
                  </div>
                  <div className="text-xs text-sky-400 font-mono-telemetry mt-0.5">
                    {h.rainProbPct}% rain
                  </div>
                  <div className="text-[11px] font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                    {Math.round(h.windKmh)} km/h
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5-Day Forecast */}
          <div className="rx-panel rounded-2xl p-4 space-y-3">
            <h2 className="text-base font-bold font-display">5-Day Outlook</h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {weather.daily.map((d) => (
                <div key={d.date} className="rx-surface-2 rounded-xl p-3 space-y-1">
                  <div className="text-xs font-mono-telemetry font-bold">
                    {new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                    {describeWeatherCode(d.weatherCode)}
                  </div>
                  <div className="text-sm font-bold font-mono-telemetry">
                    {Math.round(d.tempMaxC)}° / {Math.round(d.tempMinC)}°
                  </div>
                  <div className="text-xs text-sky-400 font-mono-telemetry">
                    Rain {d.rainProbMaxPct}% · Wind {Math.round(d.windMaxKmh)} km/h
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface RoadHazardsViewProps {
  telemetry: GeoTelemetry;
  cameras: KeralaCamera[];
  hazards: HazardReport[];
  onAddHazard: (h: Omit<HazardReport, 'id' | 'reportedAt' | 'confirmations' | 'expired'>) => void;
  onConfirmHazard: (id: string) => void;
  onToggleExpireHazard: (id: string) => void;
  onDeleteHazard: (id: string) => void;
  isLightTheme: boolean;
}

export const RoadHazardsView: React.FC<RoadHazardsViewProps> = ({
  telemetry,
  cameras,
  hazards,
  onAddHazard,
  onConfirmHazard,
  onToggleExpireHazard,
  onDeleteHazard,
  isLightTheme,
}) => {
  const [catFilter, setCatFilter] = useState<'All' | HazardCategory>('All');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [showExpired, setShowExpired] = useState(false);

  const [newCategory, setNewCategory] = useState<HazardCategory>('Pothole');
  const [newDistrict, setNewDistrict] = useState<string>('Ernakulam');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSeverity, setNewSeverity] = useState<HazardReport['severity']>('medium');
  const [pickedCoords, setPickedCoords] = useState<[number, number] | null>(null);

  const effectiveLat = pickedCoords?.[0] ?? telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
  const effectiveLng = pickedCoords?.[1] ?? telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;

  const filtered = useMemo(() => {
    return hazards.filter((h) => {
      if (!showExpired && h.expired) return false;
      if (catFilter !== 'All' && h.category !== catFilter) return false;
      if (districtFilter !== 'All' && h.district !== districtFilter) return false;
      return true;
    });
  }, [hazards, catFilter, districtFilter, showExpired]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddHazard({
      category: newCategory,
      district: newDistrict,
      title: newTitle.trim(),
      description: newDesc.trim() || `${newCategory} reported by rider.`,
      lat: effectiveLat,
      lng: effectiveLng,
      severity: newSeverity,
    });
    setNewTitle('');
    setNewDesc('');
    setPickedCoords(null);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Community Road Hazard Map</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Report and verify potholes, waterlogging, landslides, police checks, and road works across Kerala. Tap map to pin exact location.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleSubmit} className="rx-panel rounded-2xl p-4 space-y-3">
            <div className="text-sm font-bold font-display flex items-center gap-2">
              <Plus className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
              <span>Report Road Hazard</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as HazardCategory)}
                className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
              >
                {HAZARD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
              >
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Location / landmark (e.g. Palarivattom Flyover)"
              className="w-full min-h-[44px] rounded-xl px-3.5 text-sm rx-surface-2"
              required
            />

            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Details (lane blocked, water depth, etc.)"
              className="w-full min-h-[44px] rounded-xl px-3.5 text-sm rx-surface-2"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as HazardReport['severity'])}
                className="min-h-[40px] rounded-xl px-3 text-xs rx-surface-2"
              >
                <option value="low">Low Caution</option>
                <option value="medium">Medium Hazard</option>
                <option value="high">High Danger</option>
              </select>

              <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                Pin: {effectiveLat.toFixed(4)}, {effectiveLng.toFixed(4)}
              </span>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-bold"
              style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
            >
              Submit Hazard Report
            </button>
          </form>

          {/* Filters & Reports List */}
          <div className="rx-panel rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'All' | HazardCategory)}
                className="min-h-[40px] rounded-xl px-3 text-xs rx-surface-2"
              >
                <option value="All">All Categories</option>
                {HAZARD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="min-h-[40px] rounded-xl px-3 text-xs rx-surface-2"
              >
                <option value="All">All Districts</option>
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowExpired((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl text-xs font-semibold rx-surface-2"
              >
                {showExpired ? 'Hide Expired' : 'Show Expired'}
              </button>
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
                  No road hazards reported matching current filters.
                </div>
              ) : (
                filtered.map((h) => (
                  <div key={h.id} className="rx-surface-2 rounded-xl p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">
                          {h.category} · {h.title}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                          {h.district} · {h.severity} severity · {h.confirmations} confirmations
                          {h.expired ? ' · Expired' : ''}
                        </div>
                      </div>
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          h.severity === 'high' ? 'text-red-400' : 'text-amber-400'
                        }`}
                      />
                    </div>
                    <p className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                      {h.description}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onConfirmHazard(h.id)}
                        className="min-h-[36px] px-3 rounded-lg rx-panel text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Verify ({h.confirmations})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleExpireHazard(h.id)}
                        className="min-h-[36px] px-3 rounded-lg rx-panel text-xs font-semibold"
                      >
                        {h.expired ? 'Reopen' : 'Mark Cleared'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHazard(h.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg rx-panel flex items-center justify-center ml-auto text-red-400"
                        aria-label="Delete hazard report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <LiveCockpitMap
            telemetry={telemetry}
            cameras={cameras}
            showCameras={false}
            hazards={filtered}
            showHazards={true}
            routes={[]}
            selectedRouteIndex={0}
            isLightTheme={isLightTheme}
            onMapClick={(lat, lng) => setPickedCoords([lat, lng])}
            heightClass="h-[420px] lg:h-[600px]"
          />
          <div className="mt-2 text-xs" style={{ color: 'var(--rx-muted)' }}>
            Tip: Click anywhere on the map to pin coordinates before submitting a hazard report.
          </div>
        </div>
      </div>
    </div>
  );
};
