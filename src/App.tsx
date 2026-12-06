import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Battery,
  BatteryCharging,
  Bike,
  Camera,
  CloudRain,
  Compass,
  Database,
  Eye,
  Fuel,
  Gauge,
  History,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Menu,
  Mic,
  Minimize2,
  Moon,
  Music,
  Navigation,
  Palette,
  Pause,
  PhoneCall,
  Play,
  Radar,
  Settings as SettingsIcon,
  Shield,
  Sliders,
  Sun,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { LiveCockpitMap } from './components/LiveCockpitMap';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RiderXBikeLogo } from './components/RiderXBikeLogo';
import { SpeedometerGauge } from './components/SpeedometerGauge';
import { GmpStatusContext } from './context/GmpStatusContext';
import { useBatteryStatus, useWakeLock } from './hooks/useBatteryAndWakeLock';
import { useGeolocation } from './hooks/useGeolocation';
import { AIVisionView } from './modules/AIVisionView';
import {
  OnboardingAndPrivacyView,
  SettingsView,
  StorageManagementView,
  ThemeStudioView,
  WidgetEditorView,
} from './modules/CustomizationAndSystemView';
import {
  EmergencyView,
  MediaControllerState,
  MediaControlsView,
  MediaTrack,
} from './modules/EmergencyAndMediaView';
import {
  FuelManagerView,
  GarageView,
  ServiceManagerView,
} from './modules/GarageFuelServiceView';
import { KeralaCamerasView } from './modules/KeralaCamerasView';
import { NavigationView } from './modules/NavigationView';
import { RideHistoryView, RideStatisticsView } from './modules/RideHistoryStatsView';
import { CopilotActionPayload, VoiceCopilotView } from './modules/VoiceCopilotView';
import { RoadHazardsView, WeatherView } from './modules/WeatherAndHazardsView';
import {
  clearCachedCameras,
  fetchAndSyncKeralaCameras,
  loadCachedCameras,
} from './services/keralaCameras';
import {
  fetchNearbyServices,
  fetchOpenMeteoWeather,
  fetchOsrmRoutes,
  searchDestinations,
} from './services/navigation';
import {
  clearAppStorageExceptCameras,
  DEFAULT_CONTACTS,
  DEFAULT_SERVICE_ITEMS,
  DEFAULT_SETTINGS,
  DEFAULT_THEME_CONFIG,
  DEFAULT_VEHICLES,
  DEFAULT_WIDGETS,
  storageRepo,
} from './services/storage';
import {
  AppModule,
  AppSettings,
  CameraCorrection,
  CameraDatasetMeta,
  CockpitWidgetItem,
  DashboardMode,
  EmergencyContact,
  FuelLog,
  HazardReport,
  KeralaCamera,
  NavDestination,
  NearbyServiceCategory,
  NearbyServiceItem,
  RideRecord,
  RouteOption,
  ServiceItem,
  ThemeConfig,
  Vehicle,
  WeatherSnapshot,
} from './types/rider';
import {
  distanceToPolylineMeters,
  formatDistance,
  formatDuration,
  formatINR,
  haversineKm,
  headingToCardinal,
  KOCHI_PREVIEW_COORDS,
} from './utils/geo';
import { speakText, triggerVibration } from './utils/speech';
import { applyThemeToDocument } from './utils/themes';

const DRAWER_GROUPS: Array<{
  title: string;
  items: Array<{ id: AppModule; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    title: 'Cockpit & Navigation',
    items: [
      { id: 'dashboard', label: 'Main Dashboard', icon: LayoutGrid },
      { id: 'navigation', label: 'Full Navigation', icon: Navigation },
      { id: 'speedometer', label: 'Smart Speedometer', icon: Gauge },
      { id: 'nearby', label: 'Nearby Services', icon: Fuel },
    ],
  },
  {
    title: 'AI & Kerala Intelligence',
    items: [
      { id: 'vision', label: 'AI Vision Camera', icon: Eye },
      { id: 'copilot', label: 'Voice AI Copilot', icon: Mic },
      { id: 'cameras', label: 'Kerala Camera Radar', icon: Camera },
      { id: 'hazards', label: 'Road Hazard Map', icon: AlertTriangle },
      { id: 'weather', label: 'Live Weather', icon: CloudRain },
    ],
  },
  {
    title: 'Garage & Ride Logs',
    items: [
      { id: 'garage', label: 'Vehicle Garage', icon: Bike },
      { id: 'fuel', label: 'Fuel Manager', icon: Fuel },
      { id: 'service', label: 'Service Manager', icon: Wrench },
      { id: 'history', label: 'Ride History', icon: History },
      { id: 'stats', label: 'Ride Statistics', icon: TrendingUp },
    ],
  },
  {
    title: 'Safety, Media & System',
    items: [
      { id: 'emergency', label: 'Emergency Centre', icon: PhoneCall },
      { id: 'media', label: 'Media Controls', icon: Music },
      { id: 'themes', label: 'Theme Studio', icon: Palette },
      { id: 'widgets', label: 'Widget Layout Editor', icon: Sliders },
      { id: 'settings', label: 'Settings', icon: SettingsIcon },
      { id: 'onboarding', label: 'Permissions Setup', icon: Compass },
      { id: 'privacy', label: 'Privacy & Attribution', icon: Shield },
      { id: 'storage', label: 'Data & Storage', icon: Database },
      { id: 'splash', label: 'Welcome Screen', icon: Radar },
    ],
  },
];

const GMAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

export default function App() {
  // Top-level Google Maps Platform quota defense state
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Navigation & UI state
  const [module, setModule] = useState<AppModule>(() =>
    storageRepo.getOnboarded() ? 'dashboard' : 'splash'
  );
  const [dashboardMode, setDashboardMode] = useState<DashboardMode>('split');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Persisted state
  const [settings, setSettings] = useState<AppSettings>(() => storageRepo.getSettings());
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => storageRepo.getTheme());
  const [widgets, setWidgets] = useState<CockpitWidgetItem[]>(() => storageRepo.getWidgets());
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => storageRepo.getVehicles());
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>(() => storageRepo.getFuelLogs());
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>(() =>
    storageRepo.getServiceItems()
  );
  const [rides, setRides] = useState<RideRecord[]>(() => storageRepo.getRides());
  const [hazards, setHazards] = useState<HazardReport[]>(() => storageRepo.getHazards());
  const [corrections, setCorrections] = useState<CameraCorrection[]>(() =>
    storageRepo.getCorrections()
  );
  const [contacts, setContacts] = useState<EmergencyContact[]>(() => storageRepo.getContacts());
  const [favStations, setFavStations] = useState<NearbyServiceItem[]>(() =>
    storageRepo.getFavStations()
  );

  // Theme application
  const effectiveTheme = useMemo(() => applyThemeToDocument(themeConfig), [themeConfig]);

  useEffect(() => {
    storageRepo.saveTheme(themeConfig);
  }, [themeConfig]);

  useEffect(() => {
    storageRepo.saveSettings(settings);
  }, [settings]);

  // Active vehicle
  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.isActive) ?? vehicles[0] ?? null,
    [vehicles]
  );

  // Active Navigation state
  const [destination, setDestination] = useState<NavDestination | null>(null);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [nearbyQuickServiceCat, setNearbyQuickServiceCat] =
    useState<NearbyServiceCategory>('fuel');

  // Geolocation & Trip Recorder
  const handleSaveRide = useCallback((record: RideRecord) => {
    setRides((prev) => {
      const next = [record, ...prev];
      storageRepo.saveRides(next);
      return next;
    });
    if (record.vehicleId && record.distanceKm > 0) {
      setVehicles((prev) => {
        const next = prev.map((v) =>
          v.id === record.vehicleId
            ? { ...v, odometerKm: Math.round((v.odometerKm + record.distanceKm) * 10) / 10 }
            : v
        );
        storageRepo.saveVehicles(next);
        return next;
      });
    }
  }, []);

  const {
    telemetry,
    speedHistory,
    sessionMaxSpeed,
    trip,
    startTrip,
    stopTrip,
    requestLocation,
  } = useGeolocation(settings, activeVehicle, destination?.name, handleSaveRide);

  // Battery & WakeLock
  const battery = useBatteryStatus();
  useWakeLock(settings.wakeLockEnabled);

  // Kerala AI Cameras
  const [cameras, setCameras] = useState<KeralaCamera[]>([]);
  const [cameraMeta, setCameraMeta] = useState<CameraDatasetMeta | null>(null);
  const [camerasLoading, setCamerasLoading] = useState(false);
  const [camerasError, setCamerasError] = useState<string | null>(null);

  const syncCameras = useCallback(async () => {
    setCamerasLoading(true);
    setCamerasError(null);
    try {
      const res = await fetchAndSyncKeralaCameras();
      setCameras(res.cameras);
      setCameraMeta(res.meta);
    } catch (err) {
      setCamerasError(
        err instanceof Error ? err.message : 'Unable to sync Kerala AI camera dataset.'
      );
    } finally {
      setCamerasLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadCachedCameras()
      .then((cached) => {
        if (!active) return;
        if (cached.cameras.length > 0) {
          setCameras(cached.cameras);
          setCameraMeta(cached.meta);
        } else {
          syncCameras();
        }
      })
      .catch(() => {
        if (active) syncCameras();
      });
    return () => {
      active = false;
    };
  }, [syncCameras]);

  // Nearest camera & deduplicated proximity alert thresholds
  const nearestCamera = useMemo(() => {
    if (cameras.length === 0) return null;
    const lat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
    const lng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;
    let bestCam: KeralaCamera | null = null;
    let bestDist = Infinity;
    for (const c of cameras) {
      const d = haversineKm(lat, lng, c.lat, c.lng);
      if (d < bestDist) {
        bestDist = d;
        bestCam = c;
      }
    }
    return bestCam ? { camera: bestCam, distanceKm: bestDist } : null;
  }, [cameras, telemetry.lat, telemetry.lng]);

  const activeRoute = routes[selectedRouteIndex] ?? null;

  const camerasOnRoute = useMemo(() => {
    if (!activeRoute || activeRoute.coordinates.length < 2 || cameras.length === 0) return [];
    const hits: Array<{ camera: KeralaCamera; distanceToRouteM: number }> = [];
    for (const cam of cameras) {
      const distM = distanceToPolylineMeters(cam.lat, cam.lng, activeRoute.coordinates);
      if (distM <= 250) {
        hits.push({ camera: cam, distanceToRouteM: Math.round(distM) });
      }
    }
    return hits;
  }, [activeRoute, cameras]);

  // Deduplicated camera proximity alert state (1000m, 500m, 200m)
  const alertedStagesRef = useRef<Map<string, Set<number>>>(new Map());
  const [cameraBanner, setCameraBanner] = useState<{
    camera: KeralaCamera;
    distanceM: number;
    tier: 1000 | 500 | 200;
  } | null>(null);

  useEffect(() => {
    if (telemetry.status !== 'locked' || !nearestCamera) {
      setCameraBanner(null);
      return;
    }
    const distM = Math.round(nearestCamera.distanceKm * 1000);
    const camId = nearestCamera.camera.id;

    // Clear past camera alert tracking when > 1300m away
    for (const [id] of alertedStagesRef.current) {
      if (id !== camId) {
        alertedStagesRef.current.delete(id);
      }
    }
    if (distM > 1300) {
      alertedStagesRef.current.delete(camId);
      setCameraBanner(null);
      return;
    }

    const stages = alertedStagesRef.current.get(camId) ?? new Set<number>();
    alertedStagesRef.current.set(camId, stages);

    if (distM <= 200 && settings.cameraAlert200m) {
      setCameraBanner({ camera: nearestCamera.camera, distanceM: distM, tier: 200 });
      if (!stages.has(200)) {
        stages.add(200);
        triggerVibration([250, 120, 250], settings.vibrationAlertsEnabled);
        speakText(
          `Caution. ${nearestCamera.camera.category} 200 meters ahead at ${nearestCamera.camera.location}.`,
          settings.voiceAlertsEnabled
        );
      }
    } else if (distM <= 500 && settings.cameraAlert500m) {
      setCameraBanner({ camera: nearestCamera.camera, distanceM: distM, tier: 500 });
      if (!stages.has(500)) {
        stages.add(500);
        speakText(
          `${nearestCamera.camera.category} ahead in 500 meters at ${nearestCamera.camera.location}.`,
          settings.voiceAlertsEnabled
        );
      }
    } else if (distM <= 1000 && settings.cameraAlert1000m) {
      setCameraBanner({ camera: nearestCamera.camera, distanceM: distM, tier: 1000 });
      if (!stages.has(1000)) {
        stages.add(1000);
      }
    } else {
      setCameraBanner(null);
    }
  }, [
    telemetry.status,
    nearestCamera,
    settings.cameraAlert1000m,
    settings.cameraAlert500m,
    settings.cameraAlert200m,
    settings.vibrationAlertsEnabled,
    settings.voiceAlertsEnabled,
  ]);

  // Weather
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const lastWeatherCoordRef = useRef<string | null>(null);

  const refreshWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const snap = await fetchOpenMeteoWeather(telemetry.lat, telemetry.lng);
      setWeather(snap);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Failed to load weather.');
    } finally {
      setWeatherLoading(false);
    }
  }, [telemetry.lat, telemetry.lng]);

  useEffect(() => {
    const key =
      telemetry.lat !== null && telemetry.lng !== null
        ? `${telemetry.lat.toFixed(2)},${telemetry.lng.toFixed(2)}`
        : 'preview';
    if (lastWeatherCoordRef.current !== key) {
      lastWeatherCoordRef.current = key;
      refreshWeather();
    }
  }, [telemetry.lat, telemetry.lng, refreshWeather]);

  // Crash Guard (Opt-In DeviceMotion with 15s countdown)
  const [crashCountdown, setCrashCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!settings.crashGuardEnabled) return;
    const handleMotion = (ev: DeviceMotionEvent) => {
      const acc = ev.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      // > 34 m/s^2 (~3.5G) spike triggers confirmation dialog
      if (mag > 34 && crashCountdown === null) {
        setCrashCountdown(15);
        triggerVibration([400, 150, 400, 150, 400], true);
      }
    };
    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [settings.crashGuardEnabled, crashCountdown]);

  useEffect(() => {
    if (crashCountdown === null || crashCountdown <= 0) return;
    const id = window.setTimeout(() => {
      setCrashCountdown((c) => (c !== null && c > 0 ? c - 1 : c));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [crashCountdown]);

  // Media Player State (real HTMLAudioElement + Web Audio ambient tone + MediaSession)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const [tracks, setTracks] = useState<MediaTrack[]>([]);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [ambientActive, setAmbientActive] = useState(false);

  const stopAmbient = useCallback(() => {
    try {
      oscRef.current?.stop();
      oscRef.current?.disconnect();
    } catch {
      // ignore
    }
    oscRef.current = null;
    gainRef.current = null;
    setAmbientActive(false);
  }, []);

  const toggleAmbient = useCallback(() => {
    if (ambientActive) {
      stopAmbient();
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current ?? new Ctx();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 174; // calm low-frequency focus hum
      gain.gain.value = volume * 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      gainRef.current = gain;
      setAmbientActive(true);
    } catch {
      setAmbientActive(false);
    }
  }, [ambientActive, stopAmbient, volume]);

  const togglePlay = useCallback(() => {
    if (tracks.length === 0) {
      toggleAmbient();
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (ambientActive) stopAmbient();
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [tracks.length, toggleAmbient, ambientActive, stopAmbient]);

  const playTrackIndex = useCallback(
    (idx: number) => {
      if (tracks.length === 0) return;
      const safeIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
      setCurrentTrackIdx(safeIdx);
      if (ambientActive) stopAmbient();
      window.setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      }, 50);
    },
    [tracks.length, ambientActive, stopAmbient]
  );

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (gainRef.current) gainRef.current.gain.value = volume * 0.08;
  }, [volume]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const t = tracks[currentTrackIdx];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t ? t.title : ambientActive ? 'Highway Focus Tone' : 'RIDER X Cockpit',
      artist: t ? t.artist : 'RIDER X Audio',
    });
    navigator.mediaSession.setActionHandler('play', togglePlay);
    navigator.mediaSession.setActionHandler('pause', togglePlay);
    navigator.mediaSession.setActionHandler('nexttrack', () => playTrackIndex(currentTrackIdx + 1));
    navigator.mediaSession.setActionHandler('previoustrack', () => playTrackIndex(currentTrackIdx - 1));
  }, [tracks, currentTrackIdx, ambientActive, togglePlay, playTrackIndex]);

  const mediaState: MediaControllerState = {
    tracks,
    currentIndex: currentTrackIdx,
    isPlaying,
    volume,
    ambientActive,
    onTogglePlay: togglePlay,
    onNext: () => playTrackIndex(currentTrackIdx + 1),
    onPrev: () => playTrackIndex(currentTrackIdx - 1),
    onVolumeChange: setVolume,
    onUploadTracks: (fileList) => {
      const added: MediaTrack[] = Array.from(fileList).map((f, i) => ({
        id: `trk_${Date.now()}_${i}`,
        title: f.name.replace(/\.[^/.]+$/, ''),
        artist: 'Local Device Audio',
        url: URL.createObjectURL(f),
      }));
      setTracks((prev) => {
        const next = [...prev, ...added];
        if (prev.length === 0 && next.length > 0) {
          setCurrentTrackIdx(0);
        }
        return next;
      });
    },
    onSelectTrack: playTrackIndex,
    onToggleAmbient: toggleAmbient,
  };

  // Fullscreen API toggle
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Copilot Intent Execution Handler
  const handleCopilotAction = async (action: CopilotActionPayload) => {
    const originLat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
    const originLng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;

    switch (action.intent) {
      case 'navigate':
        if (action.destinationQuery) {
          try {
            const results = await searchDestinations(action.destinationQuery);
            if (results[0]) {
              const r = await fetchOsrmRoutes(originLat, originLng, results[0].lat, results[0].lng);
              setDestination(results[0]);
              setRoutes(r);
              setSelectedRouteIndex(0);
              setModule('navigation');
            }
          } catch {
            setModule('navigation');
          }
        } else {
          setModule('navigation');
        }
        break;
      case 'find_service':
        setNearbyQuickServiceCat(action.serviceCategory ?? 'fuel');
        setModule('nearby');
        try {
          await fetchNearbyServices(action.serviceCategory ?? 'fuel', originLat, originLng);
        } catch {
          // Handled inside Nearby view
        }
        break;
      case 'check_weather':
        refreshWeather();
        setModule('weather');
        break;
      case 'start_trip':
        if (!trip.recording) startTrip();
        break;
      case 'stop_trip':
        if (trip.recording) stopTrip();
        break;
      case 'show_cameras':
        setModule('cameras');
        break;
      case 'switch_theme_mode':
        if (action.themeMode) {
          setThemeConfig((prev) => ({ ...prev, mode: action.themeMode! }));
        }
        break;
      case 'quick_dial':
        setModule('emergency');
        break;
      default:
        break;
    }
  };

  // Mutators with persistence
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => setSettings((prev) => ({ ...prev, ...patch })),
    []
  );

  const googleMapsActive = Boolean(GMAPS_API_KEY) && !gmpQuotaExceeded;
  const gmpContextValue = useMemo(
    () => ({
      googleMapsActive,
      quotaExceeded: gmpQuotaExceeded,
      trafficEnabled: settings.showLiveTrafficOnMap !== false,
      setTrafficEnabled: (enabled: boolean) =>
        updateSettings({ showLiveTrafficOnMap: enabled }),
    }),
    [googleMapsActive, gmpQuotaExceeded, settings.showLiveTrafficOnMap, updateSettings]
  );

  const openModule = (m: AppModule) => {
    setModule(m);
    setDrawerOpen(false);
  };

  // Cockpit Dashboard Widget renderer
  const renderDashboardWidget = (widgetId: CockpitWidgetItem['id']) => {
    switch (widgetId) {
      case 'camera_radar':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Kerala AI Camera Radar
              </span>
              <Camera className="w-4 h-4 text-purple-400" />
            </div>
            {nearestCamera ? (
              <div>
                <div className="text-xl font-bold font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
                  {formatDistance(nearestCamera.distanceKm)}
                </div>
                <div className="text-sm font-bold truncate">{nearestCamera.camera.location}</div>
                <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                  {nearestCamera.camera.category} · {nearestCamera.camera.district}
                </div>
              </div>
            ) : (
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                {camerasLoading ? 'Syncing Kerala camera dataset...' : 'Tap Radar to sync dataset'}
              </div>
            )}
            <button
              type="button"
              onClick={() => openModule('cameras')}
              className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
            >
              Open Radar ({cameras.length})
            </button>
          </div>
        );

      case 'weather':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Live Weather ({weather?.isPreviewFallback ? 'Kochi Preview' : 'GPS'})
              </span>
              <CloudRain className="w-4 h-4 text-sky-400" />
            </div>
            {weather ? (
              <div>
                <div className="text-xl font-bold font-mono-telemetry">
                  {Math.round(weather.temperatureC)}°C · {weather.conditionText}
                </div>
                <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                  Rain {weather.rainProbabilityPct}% · Wind {Math.round(weather.windSpeedKmh)} km/h
                </div>
              </div>
            ) : (
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                Loading Open-Meteo...
              </div>
            )}
            <button
              type="button"
              onClick={() => openModule('weather')}
              className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
            >
              5-Day Forecast
            </button>
          </div>
        );

      case 'trip_telemetry':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Ride Logs & Analytics
              </span>
              <History className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
            </div>
            <div>
              <div className="text-xl font-bold font-mono-telemetry">
                {rides.length} Recorded Rides
              </div>
              <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                {rides.reduce((a, r) => a + r.distanceKm, 0).toFixed(1)} total km logged
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModule('history')}
              className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
            >
              View Ride History
            </button>
          </div>
        );

      case 'vehicle_fuel':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Active Vehicle
              </span>
              <Bike className="w-4 h-4 text-emerald-400" />
            </div>
            {activeVehicle ? (
              <div>
                <div className="text-sm font-bold truncate">{activeVehicle.name}</div>
                <div className="text-xs font-mono-telemetry mt-0.5" style={{ color: 'var(--rx-muted)' }}>
                  Odo {activeVehicle.odometerKm.toLocaleString('en-IN')} km · ~
                  {Math.round(activeVehicle.tankCapacityL * activeVehicle.mileageKmL)} km tank range
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openModule('garage')}
                className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
              >
                Garage
              </button>
              <button
                type="button"
                onClick={() => openModule('fuel')}
                className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
              >
                Log Fuel
              </button>
            </div>
          </div>
        );

      case 'hazards':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Community Road Hazards
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="text-xl font-bold font-mono-telemetry">
                {hazards.filter((h) => !h.expired).length} Active Reports
              </div>
              <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                Potholes, waterlogging & road works
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModule('hazards')}
              className="min-h-[40px] rounded-xl rx-surface-2 text-xs font-bold"
            >
              Report / View Hazards
            </button>
          </div>
        );

      case 'quick_actions':
        return (
          <div key={widgetId} className="rx-panel rounded-2xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                Quick Rider Actions
              </span>
              <PhoneCall className="w-4 h-4 text-red-400" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setNearbyQuickServiceCat('fuel');
                  openModule('nearby');
                }}
                className="min-h-[42px] rounded-xl rx-surface-2 text-xs font-bold"
              >
                Nearest Fuel
              </button>
              <button
                type="button"
                onClick={() => openModule('emergency')}
                className="min-h-[42px] rounded-xl bg-red-600/85 text-white text-xs font-bold"
              >
                Emergency SOS
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const quotaBanner = gmpQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const content =
    module === 'splash' ? (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: 'var(--rx-bg)', color: 'var(--rx-text)' }}
      >
        {quotaBanner}
        <div className="rx-panel rounded-3xl p-8 sm:p-10 max-w-lg w-full space-y-6 shadow-2xl">
          <div
            className="w-20 h-20 rounded-2xl mx-auto flex items-center justify-center rx-accent-glow"
            style={{ backgroundColor: 'var(--rx-surface-2)', border: '1px solid var(--rx-accent)' }}
          >
            <RiderXBikeLogo className="w-12 h-12" />
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl font-extrabold font-display tracking-wider">
              RIDER X
            </h1>
            <p className="text-sm font-semibold tracking-widest uppercase" style={{ color: 'var(--rx-accent)' }}>
              YOUR RIDE. YOUR INTELLIGENCE.
            </p>
            <p className="text-sm pt-2" style={{ color: 'var(--rx-muted)' }}>
              High-contrast TFT digital instrument cluster, Kerala AI camera radar, turn-by-turn navigation, and AI road vision for two-wheeler riders.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                storageRepo.setOnboarded(true);
                setModule('dashboard');
              }}
              className="flex-1 min-h-[52px] rounded-xl font-bold text-base"
              style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
            >
              Enter Cockpit
            </button>
            <button
              type="button"
              onClick={() => {
                storageRepo.setOnboarded(true);
                setModule('onboarding');
              }}
              className="flex-1 min-h-[52px] rounded-xl font-semibold text-sm rx-surface-2"
            >
              Setup Permissions
            </button>
          </div>

          <div className="flex justify-center">
            <PWAInstallButton />
          </div>
        </div>
      </div>
    ) : (
      <div
        className="min-h-screen flex flex-col pb-24"
        style={{ backgroundColor: 'var(--rx-bg)', color: 'var(--rx-text)' }}
      >
        {quotaBanner}
        <OfflineIndicator />

      {/* Hidden Audio Element synced with Media Controls */}
      <audio
        ref={audioRef}
        src={tracks[currentTrackIdx]?.url}
        onEnded={() => playTrackIndex(currentTrackIdx + 1)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Crash Guard 15s Countdown Modal */}
      {crashCountdown !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="rx-panel rounded-3xl p-6 max-w-md w-full space-y-4 border-2 border-red-500">
            <div className="flex items-center gap-3 text-red-400">
              <Activity className="w-7 h-7" />
              <h2 className="text-xl font-bold font-display">Impact Detected</h2>
            </div>
            <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
              {crashCountdown > 0
                ? `Confirm you are okay within ${crashCountdown} seconds, or choose an emergency action below. Calls are never dialed automatically.`
                : 'Countdown elapsed. Tap 112 / 108 below if you need emergency assistance.'}
            </p>
            <div className="text-4xl font-bold font-mono-telemetry text-center text-red-400">
              {crashCountdown}s
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="tel:112"
                className="min-h-[48px] rounded-xl bg-red-600 text-white font-bold flex items-center justify-center gap-2"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Call 112</span>
              </a>
              <button
                type="button"
                onClick={() => setCrashCountdown(null)}
                className="min-h-[48px] rounded-xl rx-surface-2 font-bold"
              >
                I Am Safe (Cancel)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Cockpit Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md px-3 sm:px-6 h-14 flex items-center justify-between gap-4"
        style={{
          backgroundColor: effectiveTheme.isLight
            ? 'rgba(241, 245, 249, 0.9)'
            : 'rgba(5, 8, 16, 0.88)',
          borderColor: 'var(--rx-border)',
        }}
      >
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => openModule('dashboard')}
            className="flex items-center gap-2.5 text-lg sm:text-xl font-extrabold font-display tracking-wider whitespace-nowrap shrink-0"
            aria-label="RIDER X Home"
          >
            <span
              className="w-9 h-9 rounded-xl rx-surface-2 flex items-center justify-center border shrink-0"
              style={{ borderColor: 'var(--rx-accent)' }}
            >
              <RiderXBikeLogo className="w-6 h-6" />
            </span>
            <span>
              RIDER <span style={{ color: 'var(--rx-accent)' }}>X</span>
            </span>
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-5 text-sm font-semibold">
          {(
            [
              { id: 'dashboard', label: 'Cockpit' },
              { id: 'navigation', label: 'Navigation' },
              { id: 'cameras', label: 'Kerala Radar' },
              { id: 'vision', label: 'AI Vision' },
              { id: 'garage', label: 'Garage' },
            ] as Array<{ id: AppModule; label: string }>
          ).map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => openModule(nav.id)}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors"
              style={{
                borderColor: module === nav.id ? 'var(--rx-accent)' : 'transparent',
                color: module === nav.id ? 'var(--rx-accent)' : 'var(--rx-text)',
              }}
            >
              {nav.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() =>
              setThemeConfig((prev) => ({
                ...prev,
                mode: effectiveTheme.isLight ? 'night' : 'day',
              }))
            }
            className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center"
            title="Toggle Day / Night theme"
            aria-label="Toggle Day / Night theme"
          >
            {effectiveTheme.isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center"
            title="Toggle Fullscreen"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full overflow-y-auto rx-panel p-4 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--rx-border)' }}>
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-xl rx-surface-2 flex items-center justify-center border shrink-0"
                  style={{ borderColor: 'var(--rx-accent)' }}
                >
                  <RiderXBikeLogo className="w-6 h-6" />
                </span>
                <div>
                  <div className="text-lg font-extrabold font-display">
                    RIDER <span style={{ color: 'var(--rx-accent)' }}>X</span>
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--rx-muted)' }}>
                    YOUR RIDE. YOUR INTELLIGENCE.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {DRAWER_GROUPS.map((grp) => (
              <div key={grp.title} className="space-y-1.5">
                <div className="text-xs font-semibold px-2" style={{ color: 'var(--rx-muted)' }}>
                  {grp.title}
                </div>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = module === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openModule(item.id)}
                      className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                          : { color: 'var(--rx-text)' }
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </aside>
        </div>
      )}

      {/* Kerala AI Camera Live Proximity Alert Banner */}
      {cameraBanner && (
        <div className="px-3 sm:px-6 pt-3 max-w-[1440px] w-full mx-auto">
          <div
            className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border ${
              cameraBanner.tier === 200
                ? 'bg-red-600/20 border-red-500 text-red-200'
                : cameraBanner.tier === 500
                  ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                  : 'rx-panel'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Camera className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">
                  {cameraBanner.camera.category} Ahead · {cameraBanner.distanceM} m
                </div>
                <div className="text-xs truncate opacity-90">
                  {cameraBanner.camera.location} ({cameraBanner.camera.district})
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModule('cameras')}
              className="min-h-[38px] px-3 rounded-xl rx-surface-2 text-xs font-bold shrink-0"
            >
              Radar
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 px-3 sm:px-6 py-4 max-w-[1440px] w-full mx-auto">
        {module === 'dashboard' && (
          <div className="space-y-4">
            {/* Dashboard Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl rx-surface-2 overflow-x-auto">
                {(
                  [
                    { id: 'split', label: 'Split Cockpit' },
                    { id: 'nav', label: 'Full Navigation' },
                    { id: 'speed', label: 'Full Speedometer' },
                    { id: 'minimal', label: 'Minimal Riding' },
                  ] as Array<{ id: DashboardMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDashboardMode(m.id)}
                    className="min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                    style={
                      dashboardMode === m.id
                        ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                        : { color: 'var(--rx-text)' }
                    }
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                <span>
                  {telemetry.status === 'locked'
                    ? `GPS Locked (±${telemetry.accuracyM ?? '?'}m)`
                    : telemetry.status === 'denied'
                      ? 'GPS Permission Denied'
                      : 'Acquiring GPS...'}
                </span>
                <button
                  type="button"
                  onClick={() => openModule('widgets')}
                  className="min-h-[36px] px-3 rounded-lg rx-surface-2 font-sans font-semibold"
                >
                  Edit Widgets
                </button>
              </div>
            </div>

            {dashboardMode === 'split' && (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  {widgets.find((w) => w.id === 'speedometer')?.visible !== false && (
                    <div className="lg:col-span-5">
                      <SpeedometerGauge
                        telemetry={telemetry}
                        speedHistory={speedHistory}
                        sessionMaxSpeed={sessionMaxSpeed}
                        speedLimitKmh={settings.speedLimitKmh}
                        themeConfig={themeConfig}
                        trip={trip}
                        onStartTrip={startTrip}
                        onStopTrip={stopTrip}
                        onChangeSpeedLimit={(limit) => updateSettings({ speedLimitKmh: limit })}
                      />
                    </div>
                  )}

                  {widgets.find((w) => w.id === 'map_nav')?.visible !== false && (
                    <div
                      className={
                        widgets.find((w) => w.id === 'speedometer')?.visible !== false
                          ? 'lg:col-span-7'
                          : 'lg:col-span-12'
                      }
                    >
                      <LiveCockpitMap
                        telemetry={telemetry}
                        cameras={cameras}
                        showCameras={settings.showKeralaCamerasOnMap}
                        hazards={hazards}
                        showHazards={settings.showHazardsOnMap}
                        routes={routes}
                        selectedRouteIndex={selectedRouteIndex}
                        onSelectRoute={setSelectedRouteIndex}
                        tripBreadcrumbs={trip.breadcrumbs}
                        isLightTheme={effectiveTheme.isLight}
                        heightClass="h-[380px] lg:h-full min-h-[420px]"
                        nearestCameraInfo={nearestCamera}
                        camerasOnRouteCount={camerasOnRoute.length}
                      />
                    </div>
                  )}
                </div>

                {/* Customizable Widget Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {widgets
                    .filter(
                      (w) => w.visible && w.id !== 'speedometer' && w.id !== 'map_nav'
                    )
                    .map((w) => renderDashboardWidget(w.id))}
                </div>
              </>
            )}

            {dashboardMode === 'nav' && (
              <div className="space-y-3">
                <div className="rx-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold font-display tabular-nums">
                      {telemetry.status === 'locked' && telemetry.speedKmh !== null
                        ? Math.round(telemetry.speedKmh)
                        : '--'}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                      km/h (GPS Est.) · Limit {settings.speedLimitKmh}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openModule('navigation')}
                      className="min-h-[40px] px-3.5 rounded-xl text-xs font-bold"
                      style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                    >
                      Set Destination
                    </button>
                  </div>
                </div>
                <LiveCockpitMap
                  telemetry={telemetry}
                  cameras={cameras}
                  showCameras={settings.showKeralaCamerasOnMap}
                  hazards={hazards}
                  showHazards={settings.showHazardsOnMap}
                  routes={routes}
                  selectedRouteIndex={selectedRouteIndex}
                  onSelectRoute={setSelectedRouteIndex}
                  tripBreadcrumbs={trip.breadcrumbs}
                  isLightTheme={effectiveTheme.isLight}
                  heightClass="h-[520px] lg:h-[640px]"
                  nearestCameraInfo={nearestCamera}
                  camerasOnRouteCount={camerasOnRoute.length}
                />
              </div>
            )}

            {dashboardMode === 'speed' && (
              <div className="max-w-2xl mx-auto">
                <SpeedometerGauge
                  telemetry={telemetry}
                  speedHistory={speedHistory}
                  sessionMaxSpeed={sessionMaxSpeed}
                  speedLimitKmh={settings.speedLimitKmh}
                  themeConfig={themeConfig}
                  trip={trip}
                  onStartTrip={startTrip}
                  onStopTrip={stopTrip}
                  onChangeSpeedLimit={(limit) => updateSettings({ speedLimitKmh: limit })}
                />
              </div>
            )}

            {dashboardMode === 'minimal' && (
              <div className="rx-panel rounded-3xl p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-6">
                <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                  Minimal Riding Mode · GPS Speed Estimate (uncalibrated)
                </div>
                <div className="text-7xl sm:text-8xl font-extrabold font-display tabular-nums leading-none">
                  {telemetry.status === 'locked' && telemetry.speedKmh !== null
                    ? Math.round(telemetry.speedKmh)
                    : '--'}
                </div>
                <div className="text-sm font-mono-telemetry" style={{ color: 'var(--rx-accent)' }}>
                  km/h · Limit {settings.speedLimitKmh} · Heading {headingToCardinal(telemetry.headingDeg)}
                </div>

                <div className="grid grid-cols-2 gap-3 text-left">
                  <div className="rx-surface-2 rounded-2xl p-4">
                    <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                      Nearest Kerala Camera
                    </div>
                    <div className="text-base font-bold font-mono-telemetry mt-1">
                      {nearestCamera ? formatDistance(nearestCamera.distanceKm) : '--'}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--rx-muted)' }}>
                      {nearestCamera?.camera.location ?? 'No camera data'}
                    </div>
                  </div>
                  <div className="rx-surface-2 rounded-2xl p-4">
                    <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                      Trip / Next Turn
                    </div>
                    <div className="text-base font-bold font-mono-telemetry mt-1">
                      {trip.distanceKm.toFixed(2)} km · {formatDuration(trip.durationSec)}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--rx-muted)' }}>
                      {activeRoute?.steps[0]?.instruction ?? 'No active route'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {module === 'speedometer' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <h1 className="text-xl sm:text-2xl font-bold font-display">Smart GPS Speedometer</h1>
            <SpeedometerGauge
              telemetry={telemetry}
              speedHistory={speedHistory}
              sessionMaxSpeed={sessionMaxSpeed}
              speedLimitKmh={settings.speedLimitKmh}
              themeConfig={themeConfig}
              trip={trip}
              onStartTrip={startTrip}
              onStopTrip={stopTrip}
              onChangeSpeedLimit={(limit) => updateSettings({ speedLimitKmh: limit })}
            />
          </div>
        )}

        {(module === 'navigation' || module === 'nearby') && (
          <NavigationView
            telemetry={telemetry}
            cameras={cameras}
            camerasOnRoute={camerasOnRoute}
            hazards={hazards}
            routes={routes}
            selectedRouteIndex={selectedRouteIndex}
            destination={destination}
            onSetRoutes={(dest, r) => {
              setDestination(dest);
              setRoutes(r);
              setSelectedRouteIndex(0);
            }}
            onSelectRoute={setSelectedRouteIndex}
            favStations={favStations}
            onToggleFavStation={(st) => {
              setFavStations((prev) => {
                const exists = prev.some((x) => x.id === st.id);
                const next = exists ? prev.filter((x) => x.id !== st.id) : [st, ...prev];
                storageRepo.saveFavStations(next);
                return next;
              });
            }}
            voiceAlertsEnabled={settings.voiceAlertsEnabled}
            isLightTheme={effectiveTheme.isLight}
            initialTab={module === 'nearby' ? 'nearby' : 'navigate'}
            initialServiceCategory={nearbyQuickServiceCat}
          />
        )}

        {module === 'vision' && (
          <AIVisionView voiceAlertsEnabled={settings.voiceAlertsEnabled} />
        )}

        {module === 'copilot' && (
          <VoiceCopilotView
            telemetry={telemetry}
            activeDestinationName={destination?.name}
            distanceRemainingKm={activeRoute?.distanceKm}
            etaMinutes={activeRoute?.durationMin}
            weather={weather}
            nearestCamera={nearestCamera}
            activeVehicle={activeVehicle}
            isRecordingTrip={trip.recording}
            isNightMode={!effectiveTheme.isLight}
            contacts={contacts}
            voiceAlertsEnabled={settings.voiceAlertsEnabled}
            onExecuteCopilotAction={handleCopilotAction}
          />
        )}

        {module === 'cameras' && (
          <KeralaCamerasView
            telemetry={telemetry}
            cameras={cameras}
            meta={cameraMeta}
            loading={camerasLoading}
            error={camerasError}
            onRefresh={syncCameras}
            nearestCamera={nearestCamera}
            camerasOnRoute={camerasOnRoute}
            routes={routes}
            selectedRouteIndex={selectedRouteIndex}
            hazards={hazards}
            settings={settings}
            onUpdateSettings={updateSettings}
            corrections={corrections}
            onSubmitCorrection={(corr) => {
              setCorrections((prev) => {
                const next: CameraCorrection[] = [
                  { ...corr, id: `corr_${Date.now()}`, submittedAt: new Date().toISOString() },
                  ...prev,
                ];
                storageRepo.saveCorrections(next);
                return next;
              });
            }}
            isLightTheme={effectiveTheme.isLight}
          />
        )}

        {module === 'hazards' && (
          <RoadHazardsView
            telemetry={telemetry}
            cameras={cameras}
            hazards={hazards}
            onAddHazard={(h) => {
              setHazards((prev) => {
                const next: HazardReport[] = [
                  {
                    ...h,
                    id: `haz_${Date.now()}`,
                    reportedAt: new Date().toISOString(),
                    confirmations: 1,
                    expired: false,
                  },
                  ...prev,
                ];
                storageRepo.saveHazards(next);
                return next;
              });
            }}
            onConfirmHazard={(id) => {
              setHazards((prev) => {
                const next = prev.map((h) =>
                  h.id === id ? { ...h, confirmations: h.confirmations + 1 } : h
                );
                storageRepo.saveHazards(next);
                return next;
              });
            }}
            onToggleExpireHazard={(id) => {
              setHazards((prev) => {
                const next = prev.map((h) => (h.id === id ? { ...h, expired: !h.expired } : h));
                storageRepo.saveHazards(next);
                return next;
              });
            }}
            onDeleteHazard={(id) => {
              setHazards((prev) => {
                const next = prev.filter((h) => h.id !== id);
                storageRepo.saveHazards(next);
                return next;
              });
            }}
            isLightTheme={effectiveTheme.isLight}
          />
        )}

        {module === 'weather' && (
          <WeatherView
            weather={weather}
            loading={weatherLoading}
            error={weatherError}
            onRefresh={refreshWeather}
          />
        )}

        {module === 'media' && <MediaControlsView media={mediaState} />}

        {module === 'history' && (
          <RideHistoryView
            rides={rides}
            onDeleteRide={(id) => {
              setRides((prev) => {
                const next = prev.filter((r) => r.id !== id);
                storageRepo.saveRides(next);
                return next;
              });
            }}
          />
        )}

        {module === 'stats' && <RideStatisticsView rides={rides} />}

        {module === 'garage' && (
          <GarageView
            vehicles={vehicles}
            onAddVehicle={(v) => {
              setVehicles((prev) => {
                const next = v.isActive
                  ? [v, ...prev.map((x) => ({ ...x, isActive: false }))]
                  : [v, ...prev];
                storageRepo.saveVehicles(next);
                return next;
              });
            }}
            onSetActiveVehicle={(id) => {
              setVehicles((prev) => {
                const next = prev.map((v) => ({ ...v, isActive: v.id === id }));
                storageRepo.saveVehicles(next);
                return next;
              });
            }}
            onDeleteVehicle={(id) => {
              setVehicles((prev) => {
                const filtered = prev.filter((v) => v.id !== id);
                if (filtered.length > 0 && !filtered.some((v) => v.isActive)) {
                  filtered[0] = { ...filtered[0], isActive: true };
                }
                storageRepo.saveVehicles(filtered);
                return filtered;
              });
            }}
            onUpdateOdometer={(id, odo) => {
              setVehicles((prev) => {
                const next = prev.map((v) => (v.id === id ? { ...v, odometerKm: odo } : v));
                storageRepo.saveVehicles(next);
                return next;
              });
            }}
          />
        )}

        {module === 'fuel' && (
          <FuelManagerView
            vehicles={vehicles}
            activeVehicle={activeVehicle}
            fuelLogs={fuelLogs}
            favStations={favStations}
            defaultPriceInr={settings.defaultFuelPriceInr}
            onAddFuelLog={(log) => {
              setFuelLogs((prev) => {
                const next = [{ ...log, id: `fuel_${Date.now()}` }, ...prev];
                storageRepo.saveFuelLogs(next);
                return next;
              });
            }}
            onDeleteFuelLog={(id) => {
              setFuelLogs((prev) => {
                const next = prev.filter((l) => l.id !== id);
                storageRepo.saveFuelLogs(next);
                return next;
              });
            }}
          />
        )}

        {module === 'service' && (
          <ServiceManagerView
            vehicles={vehicles}
            serviceItems={serviceItems}
            onAddServiceItem={(item) => {
              setServiceItems((prev) => {
                const next = [{ ...item, id: `srv_${Date.now()}` }, ...prev];
                storageRepo.saveServiceItems(next);
                return next;
              });
            }}
            onToggleComplete={(id) => {
              setServiceItems((prev) => {
                const next = prev.map((s) =>
                  s.id === id
                    ? {
                        ...s,
                        completed: !s.completed,
                        completedAt: !s.completed ? new Date().toISOString().slice(0, 10) : undefined,
                      }
                    : s
                );
                storageRepo.saveServiceItems(next);
                return next;
              });
            }}
            onDeleteServiceItem={(id) => {
              setServiceItems((prev) => {
                const next = prev.filter((s) => s.id !== id);
                storageRepo.saveServiceItems(next);
                return next;
              });
            }}
          />
        )}

        {module === 'emergency' && (
          <EmergencyView
            telemetry={telemetry}
            contacts={contacts}
            onAddContact={(c) => {
              setContacts((prev) => {
                const next = [...prev, { ...c, id: `cnt_${Date.now()}` }];
                storageRepo.saveContacts(next);
                return next;
              });
            }}
            onDeleteContact={(id) => {
              setContacts((prev) => {
                const next = prev.filter((c) => c.id !== id);
                storageRepo.saveContacts(next);
                return next;
              });
            }}
            crashGuardEnabled={settings.crashGuardEnabled}
            onToggleCrashGuard={() =>
              updateSettings({ crashGuardEnabled: !settings.crashGuardEnabled })
            }
            onTestCrashAlert={() => setCrashCountdown(15)}
          />
        )}

        {module === 'themes' && (
          <ThemeStudioView themeConfig={themeConfig} onUpdateTheme={setThemeConfig} />
        )}

        {module === 'widgets' && (
          <WidgetEditorView
            widgets={widgets}
            onChangeWidgets={(w) => {
              setWidgets(w);
              storageRepo.saveWidgets(w);
            }}
            onResetWidgets={() => {
              setWidgets(DEFAULT_WIDGETS);
              storageRepo.saveWidgets(DEFAULT_WIDGETS);
            }}
          />
        )}

        {module === 'settings' && (
          <SettingsView settings={settings} onUpdateSettings={updateSettings} />
        )}

        {(module === 'onboarding' || module === 'privacy') && (
          <OnboardingAndPrivacyView
            mode={module === 'onboarding' ? 'onboarding' : 'privacy'}
            telemetry={telemetry}
            onRequestLocation={requestLocation}
            onCompleteOnboarding={() => openModule('dashboard')}
          />
        )}

        {module === 'storage' && (
          <StorageManagementView
            cameraMeta={cameraMeta}
            onRefreshCameras={syncCameras}
            onClearCameraCache={async () => {
              await clearCachedCameras();
              setCameras([]);
              setCameraMeta(null);
            }}
            onClearRides={() => {
              setRides([]);
              storageRepo.saveRides([]);
            }}
            onResetAll={() => {
              clearAppStorageExceptCameras();
              setSettings(DEFAULT_SETTINGS);
              setThemeConfig(DEFAULT_THEME_CONFIG);
              setWidgets(DEFAULT_WIDGETS);
              setVehicles(DEFAULT_VEHICLES);
              setFuelLogs([]);
              setServiceItems(DEFAULT_SERVICE_ITEMS);
              setRides([]);
              setHazards([]);
              setCorrections([]);
              setContacts(DEFAULT_CONTACTS);
              setFavStations([]);
            }}
          />
        )}
      </main>

      {/* Bottom Cockpit Control Bar */}
      <footer
        className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md px-2 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3"
        style={{
          backgroundColor: effectiveTheme.isLight
            ? 'rgba(241, 245, 249, 0.94)'
            : 'rgba(5, 8, 16, 0.92)',
          borderColor: 'var(--rx-border)',
        }}
      >
        {/* Media Quick Controls */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={togglePlay}
            className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center shrink-0"
            aria-label={isPlaying || ambientActive ? 'Pause audio' : 'Play audio'}
          >
            {isPlaying || ambientActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => openModule('media')}
            className="hidden sm:flex flex-col text-left min-w-0 max-w-[140px]"
          >
            <span className="text-xs font-bold truncate">
              {tracks[currentTrackIdx]?.title ?? (ambientActive ? 'Focus Tone' : 'Media Player')}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--rx-muted)' }}>
              {isPlaying || ambientActive ? 'Playing' : 'Tap to load audio'}
            </span>
          </button>
        </div>

        {/* Weather & Battery Pills */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => openModule('weather')}
            className="min-h-[44px] px-3 rounded-xl rx-surface-2 inline-flex items-center gap-1.5 text-xs font-mono-telemetry whitespace-nowrap"
          >
            <CloudRain className="w-4 h-4 text-sky-400" />
            <span>{weather ? `${Math.round(weather.temperatureC)}°C` : '--°C'}</span>
          </button>

          {battery.supported && battery.levelPct !== null && (
            <div className="hidden md:inline-flex min-h-[44px] px-3 rounded-xl rx-surface-2 items-center gap-1.5 text-xs font-mono-telemetry whitespace-nowrap">
              {battery.charging ? (
                <BatteryCharging className="w-4 h-4 text-emerald-400" />
              ) : (
                <Battery className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
              )}
              <span>{battery.levelPct}%</span>
            </div>
          )}
        </div>

        {/* Voice Copilot, AI Vision & Quick Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openModule('copilot')}
            className="min-h-[44px] px-3 sm:px-4 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Mic className="w-4 h-4" />
            <span className="hidden sm:inline">Voice Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => openModule('vision')}
            className="min-h-[44px] px-3 rounded-xl rx-surface-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Eye className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
            <span className="hidden sm:inline">AI Vision</span>
          </button>

          <button
            type="button"
            onClick={() => openModule('settings')}
            className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center"
            aria-label="Quick Settings"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
    );

  return (
    <GmpStatusContext.Provider value={gmpContextValue}>
      {googleMapsActive ? (
        <APIProvider
          apiKey={GMAPS_API_KEY}
          language="en"
          region="IN"
          libraries={['maps', 'marker', 'core']}
        >
          {content}
        </APIProvider>
      ) : (
        content
      )}
    </GmpStatusContext.Provider>
  );
}
