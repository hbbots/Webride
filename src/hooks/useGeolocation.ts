import { useCallback, useEffect, useRef, useState } from 'react';
import { AppSettings, GeoTelemetry, RideRecord, SpeedSample, Vehicle } from '../types/rider';
import { haversineKm } from '../utils/geo';
import { speakText, triggerVibration } from '../utils/speech';

export interface ActiveTripState {
  recording: boolean;
  startedAt: string | null;
  durationSec: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  startCoords: [number, number] | null;
  breadcrumbs: [number, number][];
}

export function useGeolocation(
  settings: AppSettings,
  activeVehicle: Vehicle | null,
  destinationLabel: string | undefined,
  onSaveRide: (ride: RideRecord) => void
) {
  const [telemetry, setTelemetry] = useState<GeoTelemetry>({
    status: typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'acquiring' : 'unavailable',
    errorMessage: null,
    lat: null,
    lng: null,
    speedKmh: null,
    accuracyM: null,
    headingDeg: null,
    altitudeM: null,
    timestamp: null,
  });

  const [speedHistory, setSpeedHistory] = useState<SpeedSample[]>([]);
  const [sessionMaxSpeed, setSessionMaxSpeed] = useState(0);
  const [trip, setTrip] = useState<ActiveTripState>({
    recording: false,
    startedAt: null,
    durationSec: 0,
    distanceKm: 0,
    maxSpeedKmh: 0,
    avgSpeedKmh: 0,
    startCoords: null,
    breadcrumbs: [],
  });

  const prevPointRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const lastOverspeedAlertRef = useRef<number>(0);
  const tripRef = useRef(trip);
  tripRef.current = trip;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setTelemetry((prev) => ({
        ...prev,
        status: 'unavailable',
        errorMessage: 'Geolocation API is not supported by this browser.',
      }));
      return;
    }

    setTelemetry((prev) => ({ ...prev, status: 'acquiring', errorMessage: null }));
  }, []);

  // Tick trip duration while recording
  useEffect(() => {
    if (!trip.recording || !trip.startedAt) return;
    const startMs = new Date(trip.startedAt).getTime();
    const timer = window.setInterval(() => {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setTrip((prev) => {
        const avg = elapsedSec > 0 ? (prev.distanceKm / elapsedSec) * 3600 : 0;
        return { ...prev, durationSec: elapsedSec, avgSpeedKmh: avg };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [trip.recording, trip.startedAt]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setTelemetry((prev) => ({
        ...prev,
        status: 'unavailable',
        errorMessage: 'Geolocation API is not supported by this browser.',
      }));
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, speed, accuracy, heading, altitude } = pos.coords;
        const now = pos.timestamp || Date.now();

        let computedSpeedKmh: number | null = null;
        if (typeof speed === 'number' && !Number.isNaN(speed) && speed >= 0) {
          computedSpeedKmh = speed * 3.6;
        } else if (prevPointRef.current) {
          const dtSec = (now - prevPointRef.current.time) / 1000;
          if (dtSec >= 1 && dtSec <= 15 && accuracy <= 50) {
            const distKm = haversineKm(prevPointRef.current.lat, prevPointRef.current.lng, latitude, longitude);
            if (distKm > 0.005) {
              computedSpeedKmh = (distKm / dtSec) * 3600;
            } else {
              computedSpeedKmh = 0;
            }
          }
        }

        const safeSpeed = computedSpeedKmh !== null ? Math.min(240, Math.max(0, computedSpeedKmh)) : null;

        setTelemetry({
          status: 'locked',
          errorMessage: null,
          lat: latitude,
          lng: longitude,
          speedKmh: safeSpeed,
          accuracyM: typeof accuracy === 'number' ? Math.round(accuracy) : null,
          headingDeg: typeof heading === 'number' && !Number.isNaN(heading) ? Math.round(heading) : null,
          altitudeM: typeof altitude === 'number' && !Number.isNaN(altitude) ? Math.round(altitude) : null,
          timestamp: now,
        });

        if (safeSpeed !== null) {
          setSessionMaxSpeed((m) => Math.max(m, safeSpeed));
          setSpeedHistory((prev) => [...prev.slice(-59), { t: now, speedKmh: Number(safeSpeed.toFixed(1)) }]);

          // Overspeed alert
          const limit = settingsRef.current.speedLimitKmh;
          if (safeSpeed > limit && now - lastOverspeedAlertRef.current > 10_000) {
            lastOverspeedAlertRef.current = now;
            speakText(
              `Speed alert. ${Math.round(safeSpeed)} kilometers per hour exceeds your ${limit} limit.`,
              settingsRef.current.voiceAlertsEnabled
            );
            triggerVibration([200, 100, 200], settingsRef.current.vibrationAlertsEnabled);
          }
        }

        // Trip recording accumulation
        if (tripRef.current.recording && prevPointRef.current) {
          const segKm = haversineKm(prevPointRef.current.lat, prevPointRef.current.lng, latitude, longitude);
          // Filter GPS jitter spikes when accuracy is poor
          const minMoveKm = accuracy > 35 ? 0.025 : 0.005;
          setTrip((prev) => {
            const nextDist = segKm >= minMoveKm && segKm < 2 ? prev.distanceKm + segKm : prev.distanceKm;
            const nextMax = safeSpeed !== null ? Math.max(prev.maxSpeedKmh, safeSpeed) : prev.maxSpeedKmh;
            const nextBreadcrumbs: [number, number][] =
              segKm >= 0.015 || prev.breadcrumbs.length === 0
                ? [...prev.breadcrumbs.slice(-499), [latitude, longitude]]
                : prev.breadcrumbs;
            const elapsedSec = prev.startedAt
              ? Math.max(1, (Date.now() - new Date(prev.startedAt).getTime()) / 1000)
              : 1;
            return {
              ...prev,
              distanceKm: nextDist,
              maxSpeedKmh: nextMax,
              avgSpeedKmh: (nextDist / elapsedSec) * 3600,
              startCoords: prev.startCoords ?? [latitude, longitude],
              breadcrumbs: nextBreadcrumbs,
            };
          });
        } else if (tripRef.current.recording && !tripRef.current.startCoords) {
          setTrip((prev) => ({
            ...prev,
            startCoords: [latitude, longitude],
            breadcrumbs: [[latitude, longitude]],
          }));
        }

        prevPointRef.current = { lat: latitude, lng: longitude, time: now };
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setTelemetry((prev) => ({
          ...prev,
          status: denied ? 'denied' : 'acquiring',
          errorMessage: err.message || (denied ? 'Location permission denied.' : 'Waiting for GPS signal.'),
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  const startTrip = useCallback(() => {
    const startPt: [number, number] | null =
      telemetry.lat !== null && telemetry.lng !== null ? [telemetry.lat, telemetry.lng] : null;
    setTrip({
      recording: true,
      startedAt: new Date().toISOString(),
      durationSec: 0,
      distanceKm: 0,
      maxSpeedKmh: telemetry.speedKmh ?? 0,
      avgSpeedKmh: 0,
      startCoords: startPt,
      breadcrumbs: startPt ? [startPt] : [],
    });
    speakText('Trip recording started.', settings.voiceAlertsEnabled, 1000);
  }, [telemetry.lat, telemetry.lng, telemetry.speedKmh, settings.voiceAlertsEnabled]);

  const stopTrip = useCallback(() => {
    const curr = tripRef.current;
    if (!curr.recording || !curr.startedAt) return null;

    const endedAt = new Date().toISOString();
    const durationSec = Math.max(1, Math.floor((Date.now() - new Date(curr.startedAt).getTime()) / 1000));
    const avgSpeed = (curr.distanceKm / durationSec) * 3600;
    const mileage = activeVehicle?.mileageKmL && activeVehicle.mileageKmL > 0 ? activeVehicle.mileageKmL : 45;
    const estCost = (curr.distanceKm / mileage) * settings.defaultFuelPriceInr;
    const endPt: [number, number] | null =
      telemetry.lat !== null && telemetry.lng !== null
        ? [telemetry.lat, telemetry.lng]
        : curr.breadcrumbs[curr.breadcrumbs.length - 1] ?? null;

    const record: RideRecord = {
      id: `ride_${Date.now()}`,
      startedAt: curr.startedAt,
      endedAt,
      durationSec,
      distanceKm: Number(curr.distanceKm.toFixed(2)),
      maxSpeedKmh: Number(curr.maxSpeedKmh.toFixed(1)),
      avgSpeedKmh: Number(avgSpeed.toFixed(1)),
      vehicleId: activeVehicle?.id ?? null,
      vehicleName: activeVehicle?.name ?? 'Default Two-Wheeler',
      estimatedFuelCostInr: Number(estCost.toFixed(2)),
      startCoords: curr.startCoords,
      endCoords: endPt,
      destinationLabel,
      breadcrumbs: curr.breadcrumbs,
    };

    onSaveRide(record);
    setTrip({
      recording: false,
      startedAt: null,
      durationSec: 0,
      distanceKm: 0,
      maxSpeedKmh: 0,
      avgSpeedKmh: 0,
      startCoords: null,
      breadcrumbs: [],
    });
    speakText(
      `Trip saved. ${record.distanceKm.toFixed(1)} kilometers recorded.`,
      settings.voiceAlertsEnabled,
      1000
    );
    return record;
  }, [activeVehicle, destinationLabel, onSaveRide, settings.defaultFuelPriceInr, settings.voiceAlertsEnabled, telemetry.lat, telemetry.lng]);

  return {
    telemetry,
    speedHistory,
    sessionMaxSpeed,
    trip,
    startTrip,
    stopTrip,
    requestLocation,
  };
}
