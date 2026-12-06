import React, { useMemo } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { RideRecord } from '../types/rider';
import { formatDuration, formatINR } from '../utils/geo';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const RideHistoryView: React.FC<{
  rides: RideRecord[];
  onDeleteRide: (id: string) => void;
}> = ({ rides, onDeleteRide }) => {
  const exportJson = () => {
    triggerDownload(
      `riderx-rides-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(rides, null, 2),
      'application/json'
    );
  };

  const exportText = () => {
    const lines = rides.map(
      (r, i) =>
        `${i + 1}. ${new Date(r.startedAt).toLocaleString('en-IN')} | ${r.vehicleName} | ${r.distanceKm.toFixed(2)} km | ${formatDuration(r.durationSec)} | Max ${r.maxSpeedKmh} km/h | Avg ${r.avgSpeedKmh} km/h | Est Fuel ${formatINR(r.estimatedFuelCostInr)}`
    );
    triggerDownload(
      `riderx-rides-${new Date().toISOString().slice(0, 10)}.txt`,
      lines.join('\n') || 'No recorded rides.',
      'text/plain'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Ride History</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Saved GPS-recorded trips with distance, speed telemetry, and INR fuel estimates.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportText}
            disabled={rides.length === 0}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold rx-surface-2 inline-flex items-center gap-2 disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            <span>Export Text</span>
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={rides.length === 0}
            className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-40"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Download className="w-4 h-4" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {rides.length === 0 ? (
        <div className="rx-panel rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
          No completed trips recorded yet. Use Start Trip Recording on the Dashboard or Smart Speedometer to log a real ride.
        </div>
      ) : (
        <div className="space-y-3">
          {rides.map((r) => (
            <div key={r.id} className="rx-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">
                  {r.destinationLabel ? `Ride to ${r.destinationLabel}` : `${r.vehicleName} Trip`}
                </div>
                <div className="text-xs font-mono-telemetry mt-0.5" style={{ color: 'var(--rx-muted)' }}>
                  {new Date(r.startedAt).toLocaleString('en-IN')} · {r.vehicleName}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono-telemetry mt-2">
                  <span>Dist: {r.distanceKm.toFixed(2)} km</span>
                  <span>Time: {formatDuration(r.durationSec)}</span>
                  <span>Max: {r.maxSpeedKmh} km/h</span>
                  <span>Avg: {r.avgSpeedKmh} km/h</span>
                  <span>Est. Fuel: {formatINR(r.estimatedFuelCostInr)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteRide(r.id)}
                className="min-h-[40px] min-w-[40px] rounded-xl rx-surface-2 flex items-center justify-center text-red-400"
                aria-label="Delete ride"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const RideStatisticsView: React.FC<{ rides: RideRecord[] }> = ({ rides }) => {
  const stats = useMemo(() => {
    const totalDist = rides.reduce((a, r) => a + r.distanceKm, 0);
    const totalSec = rides.reduce((a, r) => a + r.durationSec, 0);
    const totalFuelCost = rides.reduce((a, r) => a + r.estimatedFuelCostInr, 0);
    const topSpeed = rides.reduce((m, r) => Math.max(m, r.maxSpeedKmh), 0);
    const avgSpeed = totalSec > 0 ? (totalDist / totalSec) * 3600 : 0;
    return { totalDist, totalSec, totalFuelCost, topSpeed, avgSpeed };
  }, [rides]);

  const recent = rides.slice(0, 10).reverse();
  const maxBarDist = Math.max(1, ...recent.map((r) => r.distanceKm));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Ride Statistics & Analytics</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Aggregated performance telemetry computed strictly from your recorded trips.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Total Rides</div>
          <div className="text-2xl font-bold font-mono-telemetry mt-1">{rides.length}</div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Total Distance</div>
          <div className="text-2xl font-bold font-mono-telemetry mt-1" style={{ color: 'var(--rx-accent)' }}>
            {stats.totalDist.toFixed(1)} km
          </div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Riding Time</div>
          <div className="text-2xl font-bold font-mono-telemetry mt-1">{formatDuration(stats.totalSec)}</div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Top / Avg Speed</div>
          <div className="text-2xl font-bold font-mono-telemetry mt-1">
            {Math.round(stats.topSpeed)} / {Math.round(stats.avgSpeed)}
          </div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Est. Fuel Cost</div>
          <div className="text-2xl font-bold font-mono-telemetry mt-1">{formatINR(stats.totalFuelCost)}</div>
        </div>
      </div>

      <div className="rx-panel rounded-2xl p-5 space-y-3">
        <div className="text-sm font-bold font-display">Recent Trip Distance Breakdown (km)</div>
        {recent.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
            Record at least one ride to view distance & speed charts.
          </div>
        ) : (
          <div className="grid grid-cols-10 gap-2 items-end h-44 pt-4">
            {recent.map((r) => {
              const pct = Math.max(8, Math.round((r.distanceKm / maxBarDist) * 100));
              return (
                <div key={r.id} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                    {r.distanceKm.toFixed(1)}
                  </span>
                  <div
                    className="w-full max-w-[36px] rounded-t-lg transition-all"
                    style={{ height: `${pct}%`, backgroundColor: 'var(--rx-accent)' }}
                    title={`${r.distanceKm.toFixed(2)} km · Max ${r.maxSpeedKmh} km/h`}
                  />
                  <span className="text-[10px] font-mono-telemetry truncate max-w-full" style={{ color: 'var(--rx-muted)' }}>
                    {new Date(r.startedAt).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
