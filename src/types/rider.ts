export type AppModule =
  | 'splash'
  | 'onboarding'
  | 'dashboard'
  | 'navigation'
  | 'speedometer'
  | 'vision'
  | 'cameras'
  | 'hazards'
  | 'weather'
  | 'media'
  | 'copilot'
  | 'history'
  | 'stats'
  | 'garage'
  | 'fuel'
  | 'service'
  | 'emergency'
  | 'nearby'
  | 'themes'
  | 'widgets'
  | 'settings'
  | 'privacy'
  | 'storage';

export type DashboardMode = 'split' | 'nav' | 'speed' | 'minimal';

export type ThemeMode = 'night' | 'day' | 'auto';
export type GaugeShape = 'arc' | 'semicircle' | 'ring' | 'bar';
export type SpeedoStyle = 'cyber' | 'sport' | 'classic' | 'minimal';
export type NumberFontStyle = 'orbitron' | 'mono' | 'rajdhani';

export interface ThemePreset {
  id: string;
  name: string;
  isLight: boolean;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  glow: string;
}

export interface ThemeConfig {
  activeThemeId: string;
  mode: ThemeMode;
  gaugeShape: GaugeShape;
  speedoStyle: SpeedoStyle;
  numberFont: NumberFontStyle;
  neonIntensity: number; // 0 to 1
  animationIntensity: number; // 0 to 1
  customTheme: ThemePreset;
}

export type KeralaCameraCategory = 'AI Camera' | 'PVDS' | 'SVDS' | 'Other';

export interface KeralaCamera {
  id: string;
  uniqueId: string;
  district: string;
  location: string;
  lat: number;
  lng: number;
  rawType: string;
  category: KeralaCameraCategory;
}

export interface CameraDatasetMeta {
  sourceUrl: string;
  repoUrl: string;
  lastSyncedAt: string | null;
  totalRawCount: number;
  validCount: number;
  duplicateIdsHandled: number;
  invalidCount: number;
  verificationStatus: string;
  fromCache: boolean;
}

export interface CameraCorrection {
  id: string;
  cameraId: string;
  cameraLocation: string;
  district: string;
  issueType: 'wrong_location' | 'removed' | 'wrong_type' | 'duplicate' | 'new_camera';
  suggestedLat?: number;
  suggestedLng?: number;
  notes: string;
  submittedAt: string;
}

export type GpsStatus = 'acquiring' | 'locked' | 'denied' | 'unavailable';

export interface GeoTelemetry {
  status: GpsStatus;
  errorMessage: string | null;
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  accuracyM: number | null;
  headingDeg: number | null;
  altitudeM: number | null;
  timestamp: number | null;
}

export interface SpeedSample {
  t: number;
  speedKmh: number;
}

export interface RouteStep {
  instruction: string;
  distanceM: number;
  durationS: number;
  maneuverType: string;
  modifier?: string;
  name: string;
  location: [number, number]; // [lat, lng]
}

export interface RouteOption {
  id: string;
  summary: string;
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng][]
  steps: RouteStep[];
}

export interface NavDestination {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

export type NearbyServiceCategory =
  | 'fuel'
  | 'hospital'
  | 'repair'
  | 'restaurant'
  | 'parking'
  | 'police';

export interface NearbyServiceItem {
  id: string;
  name: string;
  category: NearbyServiceCategory;
  lat: number;
  lng: number;
  address?: string;
  phone?: string;
  distanceKm?: number;
}

export type HazardCategory =
  | 'Pothole'
  | 'Waterlogging'
  | 'Landslide'
  | 'Accident'
  | 'Police Check'
  | 'Road Construction'
  | 'Traffic Jam'
  | 'Bad Road';

export interface HazardReport {
  id: string;
  category: HazardCategory;
  district: string;
  title: string;
  description: string;
  lat: number;
  lng: number;
  severity: 'low' | 'medium' | 'high';
  reportedAt: string;
  confirmations: number;
  expired: boolean;
}

export interface WeatherSnapshot {
  lat: number;
  lng: number;
  locationLabel: string;
  isPreviewFallback: boolean;
  fetchedAt: string;
  temperatureC: number;
  apparentTempC: number;
  rainProbabilityPct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  visibilityKm: number | null;
  weatherCode: number;
  conditionText: string;
  advisory: string;
  hourly: Array<{
    time: string;
    tempC: number;
    rainProbPct: number;
    windKmh: number;
  }>;
  daily: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    rainProbMaxPct: number;
    windMaxKmh: number;
    weatherCode: number;
  }>;
}

export interface Vehicle {
  id: string;
  name: string;
  makeModel: string;
  type: 'Scooter' | 'Motorcycle' | 'EV Two-Wheeler';
  registration: string;
  tankCapacityL: number;
  mileageKmL: number;
  odometerKm: number;
  serviceIntervalKm: number;
  lastServiceKm: number;
  lastServiceDate: string;
  insuranceExpiry: string;
  pucExpiry: string;
  rcExpiry: string;
  isActive: boolean;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  date: string;
  litres: number;
  pricePerLitreInr: number;
  totalInr: number;
  odometerKm: number;
  stationName: string;
  fullTank: boolean;
}

export interface ServiceItem {
  id: string;
  vehicleId: string;
  title: string;
  dueOdometerKm: number;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
  costInr?: number;
  notes?: string;
}

export interface RideRecord {
  id: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  vehicleId: string | null;
  vehicleName: string;
  estimatedFuelCostInr: number;
  startCoords: [number, number] | null;
  endCoords: [number, number] | null;
  destinationLabel?: string;
  breadcrumbs: [number, number][];
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  isQuickDial: boolean;
}

export type CockpitWidgetId =
  | 'speedometer'
  | 'map_nav'
  | 'camera_radar'
  | 'weather'
  | 'trip_telemetry'
  | 'vehicle_fuel'
  | 'hazards'
  | 'quick_actions';

export interface CockpitWidgetItem {
  id: CockpitWidgetId;
  label: string;
  visible: boolean;
}

export interface AppSettings {
  speedLimitKmh: number;
  voiceAlertsEnabled: boolean;
  vibrationAlertsEnabled: boolean;
  cameraAlert1000m: boolean;
  cameraAlert500m: boolean;
  cameraAlert200m: boolean;
  wakeLockEnabled: boolean;
  crashGuardEnabled: boolean;
  defaultFuelPriceInr: number;
  showKeralaCamerasOnMap: boolean;
  showHazardsOnMap: boolean;
  showLiveTrafficOnMap?: boolean;
}
