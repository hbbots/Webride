import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Flag,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { LiveCockpitMap } from '../components/LiveCockpitMap';
import {
  AppSettings,
  CameraCorrection,
  CameraDatasetMeta,
  GeoTelemetry,
  HazardReport,
  KeralaCamera,
  KeralaCameraCategory,
  RouteOption,
} from '../types/rider';
import { formatDistance, haversineKm, KERALA_DISTRICTS, KOCHI_PREVIEW_COORDS } from '../utils/geo';

interface KeralaCamerasViewProps {
  telemetry: GeoTelemetry;
  cameras: KeralaCamera[];
  meta: CameraDatasetMeta | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  nearestCamera: { camera: KeralaCamera; distanceKm: number } | null;
  camerasOnRoute: Array<{ camera: KeralaCamera; distanceToRouteM: number }>;
  routes: RouteOption[];
  selectedRouteIndex: number;
  hazards: HazardReport[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  corrections: CameraCorrection[];
  onSubmitCorrection: (corr: Omit<CameraCorrection, 'id' | 'submittedAt'>) => void;
  isLightTheme: boolean;
}

const CATEGORIES: Array<'All' | KeralaCameraCategory> = [
  'All',
  'AI Camera',
  'PVDS',
  'SVDS',
  'Other',
];

export const KeralaCamerasView: React.FC<KeralaCamerasViewProps> = ({
  telemetry,
  cameras,
  meta,
  loading,
  error,
  onRefresh,
  nearestCamera,
  camerasOnRoute,
  routes,
  selectedRouteIndex,
  hazards,
  settings,
  onUpdateSettings,
  corrections,
  onSubmitCorrection,
  isLightTheme,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | KeralaCameraCategory>('All');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [searchText, setSearchText] = useState('');
  const [selectedCamera, setSelectedCamera] = useState<KeralaCamera | null>(null);

  const [issueType, setIssueType] = useState<CameraCorrection['issueType']>('wrong_location');
  const [issueNotes, setIssueNotes] = useState('');
  const [suggestedLat, setSuggestedLat] = useState('');
  const [suggestedLng, setSuggestedLng] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);

  const refLat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
  const refLng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;

  const availableDistricts = useMemo(() => {
    const set = new Set<string>(KERALA_DISTRICTS);
    cameras.forEach((c) => set.add(c.district));
    return ['All', ...Array.from(set)];
  }, [cameras]);

  const filteredWithDistance = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return cameras
      .filter((c) => {
        if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
        if (districtFilter !== 'All' && c.district !== districtFilter) return false;
        if (
          q &&
          !c.location.toLowerCase().includes(q) &&
          !c.district.toLowerCase().includes(q) &&
          !c.uniqueId.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((cam) => ({
        cam,
        distanceKm: haversineKm(refLat, refLng, cam.lat, cam.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [cameras, categoryFilter, districtFilter, searchText, refLat, refLng]);

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedCamera;
    if (!target && issueType !== 'new_camera') return;
    if (!issueNotes.trim()) return;

    onSubmitCorrection({
      cameraId: target?.id ?? 'NEW',
      cameraLocation: target?.location ?? 'Rider Reported Location',
      district: target?.district ?? (districtFilter !== 'All' ? districtFilter : 'Ernakulam'),
      issueType,
      suggestedLat: suggestedLat ? Number(suggestedLat) : undefined,
      suggestedLng: suggestedLng ? Number(suggestedLng) : undefined,
      notes: issueNotes.trim(),
    });
    setIssueNotes('');
    setSuggestedLat('');
    setSuggestedLng('');
    setFeedbackSaved(true);
    window.setTimeout(() => setFeedbackSaved(false), 3000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Kerala AI Camera Radar</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Offline-cached community Kerala camera coordinates with proximity voice and vibration alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 shrink-0"
          style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Syncing Feed...' : 'Refresh Dataset'}</span>
        </button>
      </div>

      {/* Dataset Attribution & Verification Box */}
      <div className="rx-panel rounded-2xl p-4 space-y-2 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold">
            Third-Party Community Dataset · Not an Official Live Government Feed
          </div>
          {meta?.repoUrl && (
            <a
              href={meta.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
              style={{ color: 'var(--rx-accent)' }}
            >
              <span>KeralaAICameraTracker Repo</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
          <span>Valid Cameras: {meta?.validCount ?? cameras.length}</span>
          <span>Duplicates Resolved: {meta?.duplicateIdsHandled ?? 0}</span>
          <span>Invalid Coords Skipped: {meta?.invalidCount ?? 0}</span>
          <span>
            Last Sync:{' '}
            {meta?.lastSyncedAt
              ? new Date(meta.lastSyncedAt).toLocaleString('en-IN')
              : 'Not synced yet'}
          </span>
          <span>Source: {meta?.fromCache ? 'Offline Cache (IndexedDB)' : 'Live GitHub Raw JSON'}</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-sm text-amber-300">
          {error}
        </div>
      )}

      {/* Nearest & Route Camera Highlights + Alert Threshold Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
            Nearest Camera ({telemetry.status === 'locked' ? 'Live GPS' : 'Kochi Preview'})
          </div>
          {nearestCamera ? (
            <div className="mt-1">
              <div className="text-lg font-bold font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
                {formatDistance(nearestCamera.distanceKm)}
              </div>
              <div className="text-sm font-semibold truncate">{nearestCamera.camera.location}</div>
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                {nearestCamera.camera.category} · {nearestCamera.camera.district}
              </div>
            </div>
          ) : (
            <div className="mt-2 text-sm" style={{ color: 'var(--rx-muted)' }}>
              No camera data loaded
            </div>
          )}
        </div>

        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
            Active Route Cameras
          </div>
          <div className="mt-1 text-lg font-bold font-mono-telemetry">
            {routes.length > 0 ? `${camerasOnRoute.length} cameras` : 'No active route'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--rx-muted)' }}>
            {routes.length > 0
              ? 'Detected within 250m of selected OSRM route polyline'
              : 'Plan a route in Navigation to scan cameras ahead'}
          </div>
        </div>

        <div className="rx-panel rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
            Proximity Alert Thresholds
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'cameraAlert1000m' as const, label: '1 km Banner' },
              { key: 'cameraAlert500m' as const, label: '500 m Voice' },
              { key: 'cameraAlert200m' as const, label: '200 m Vibrate' },
            ].map((t) => {
              const active = settings[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onUpdateSettings({ [t.key]: !active })}
                  className="min-h-[38px] px-3 rounded-lg text-xs font-semibold border transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                      : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                  }
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rx-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl rx-surface-2 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className="min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap"
              style={
                categoryFilter === cat
                  ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                  : { color: 'var(--rx-text)' }
              }
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by Kerala District"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
        >
          {availableDistricts.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All 14 Kerala Districts' : d}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--rx-muted)' }} />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search junction, location, or camera ID..."
            className="w-full min-h-[44px] rounded-xl pl-9 pr-3 text-sm rx-surface-2 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Camera List */}
        <div className="lg:col-span-5 rx-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
            <span>Showing {Math.min(100, filteredWithDistance.length)} of {filteredWithDistance.length} matches</span>
            <span>Sorted by distance</span>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredWithDistance.slice(0, 100).map(({ cam, distanceKm }) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setSelectedCamera(cam)}
                className="w-full text-left rx-surface-2 rounded-xl p-3 flex items-start justify-between gap-2 border transition-colors"
                style={
                  selectedCamera?.id === cam.id
                    ? { borderColor: 'var(--rx-accent)' }
                    : { borderColor: 'transparent' }
                }
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{cam.location}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--rx-muted)' }}>
                    {cam.category} ({cam.rawType}) · {cam.district} · ID {cam.uniqueId}
                  </div>
                </div>
                <div className="text-xs font-mono-telemetry font-bold shrink-0" style={{ color: 'var(--rx-accent)' }}>
                  {formatDistance(distanceKm)}
                </div>
              </button>
            ))}
            {filteredWithDistance.length === 0 && (
              <div className="py-10 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
                No cameras match the active filters.
              </div>
            )}
          </div>
        </div>

        {/* Map + Correction Feedback */}
        <div className="lg:col-span-7 space-y-4">
          <LiveCockpitMap
            telemetry={telemetry}
            cameras={filteredWithDistance.map((x) => x.cam)}
            showCameras={true}
            hazards={hazards}
            showHazards={false}
            routes={routes}
            selectedRouteIndex={selectedRouteIndex}
            isLightTheme={isLightTheme}
            heightClass="h-[340px]"
            nearestCameraInfo={nearestCamera}
            camerasOnRouteCount={camerasOnRoute.length}
          />

          <form onSubmit={handleFeedbackSubmit} className="rx-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold font-display">
                <Flag className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
                <span>Submit Camera Location Correction Feedback</span>
              </div>
              {corrections.length > 0 && (
                <span className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                  {corrections.length} saved locally
                </span>
              )}
            </div>

            <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
              {selectedCamera
                ? `Selected: ${selectedCamera.location} (${selectedCamera.district} · ID ${selectedCamera.uniqueId})`
                : 'Select a camera from the list on the left, or choose "New Missing Camera" below.'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as CameraCorrection['issueType'])}
                className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
              >
                <option value="wrong_location">Wrong Coordinates</option>
                <option value="wrong_type">Wrong Camera Type</option>
                <option value="removed">Camera Removed</option>
                <option value="duplicate">Duplicate Entry</option>
                <option value="new_camera">New Missing Camera</option>
              </select>
              <input
                type="number"
                step="any"
                value={suggestedLat}
                onChange={(e) => setSuggestedLat(e.target.value)}
                placeholder="Corrected Lat (optional)"
                className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
              />
              <input
                type="number"
                step="any"
                value={suggestedLng}
                onChange={(e) => setSuggestedLng(e.target.value)}
                placeholder="Corrected Long (optional)"
                className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Describe junction landmark or issue..."
                className="flex-1 min-h-[44px] rounded-xl px-3.5 text-sm rx-surface-2"
                required
              />
              <button
                type="submit"
                disabled={!selectedCamera && issueType !== 'new_camera'}
                className="min-h-[44px] px-4 rounded-xl text-sm font-bold shrink-0 disabled:opacity-40"
                style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
              >
                Save Report
              </button>
            </div>

            {feedbackSaved && (
              <div className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Correction saved locally. You can export all reports in Data & Storage.</span>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
