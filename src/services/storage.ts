import {
  AppSettings,
  CameraCorrection,
  CockpitWidgetItem,
  EmergencyContact,
  FuelLog,
  HazardReport,
  NearbyServiceItem,
  RideRecord,
  ServiceItem,
  ThemeConfig,
  Vehicle,
} from '../types/rider';
import { BUILTIN_THEMES } from '../utils/themes';

const KEYS = {
  ONBOARDED: 'riderx_onboarded_v1',
  SETTINGS: 'riderx_settings_v1',
  THEME: 'riderx_theme_v1',
  WIDGETS: 'riderx_widgets_v1',
  VEHICLES: 'riderx_vehicles_v1',
  FUEL_LOGS: 'riderx_fuel_logs_v1',
  SERVICE_ITEMS: 'riderx_service_items_v1',
  RIDES: 'riderx_rides_v1',
  HAZARDS: 'riderx_hazards_v1',
  CORRECTIONS: 'riderx_cam_corrections_v1',
  CONTACTS: 'riderx_emergency_contacts_v1',
  FAV_STATIONS: 'riderx_fav_stations_v1',
  CAMERA_META: 'riderx_camera_meta_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  speedLimitKmh: 60,
  voiceAlertsEnabled: true,
  vibrationAlertsEnabled: true,
  cameraAlert1000m: true,
  cameraAlert500m: true,
  cameraAlert200m: true,
  wakeLockEnabled: true,
  crashGuardEnabled: false,
  defaultFuelPriceInr: 107.5,
  showKeralaCamerasOnMap: true,
  showHazardsOnMap: true,
  showLiveTrafficOnMap: true,
};

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  activeThemeId: 'neon-blue',
  mode: 'night',
  gaugeShape: 'arc',
  speedoStyle: 'cyber',
  numberFont: 'orbitron',
  neonIntensity: 0.7,
  animationIntensity: 0.85,
  customTheme: {
    ...BUILTIN_THEMES[0],
    id: 'custom',
    name: 'Custom Cockpit',
  },
};

export const DEFAULT_WIDGETS: CockpitWidgetItem[] = [
  { id: 'speedometer', label: 'Smart Speedometer', visible: true },
  { id: 'map_nav', label: 'Live Map & Navigation', visible: true },
  { id: 'camera_radar', label: 'Kerala AI Camera Radar', visible: true },
  { id: 'weather', label: 'Live Weather Advisory', visible: true },
  { id: 'trip_telemetry', label: 'Trip Telemetry & Chart', visible: true },
  { id: 'vehicle_fuel', label: 'Active Vehicle & Range', visible: true },
  { id: 'hazards', label: 'Nearby Road Hazards', visible: true },
  { id: 'quick_actions', label: 'Quick Rider Actions', visible: true },
];

export function createHondaDioPreset(): Vehicle {
  return {
    id: `veh_dio_${Date.now()}`,
    name: 'Honda Dio 125 X Edition',
    makeModel: 'Honda Dio 125 Smart / X Edition',
    type: 'Scooter',
    registration: 'KL-07-DX-2025',
    tankCapacityL: 5.3,
    mileageKmL: 48,
    odometerKm: 2450,
    serviceIntervalKm: 4000,
    lastServiceKm: 1000,
    lastServiceDate: new Date(Date.now() - 45 * 86400_000).toISOString().slice(0, 10),
    insuranceExpiry: new Date(Date.now() + 220 * 86400_000).toISOString().slice(0, 10),
    pucExpiry: new Date(Date.now() + 140 * 86400_000).toISOString().slice(0, 10),
    rcExpiry: new Date(Date.now() + 3650 * 86400_000).toISOString().slice(0, 10),
    isActive: true,
  };
}

export const DEFAULT_VEHICLES: Vehicle[] = [
  {
    id: 'veh_dio_125_x',
    name: 'Honda Dio 125 X Edition',
    makeModel: 'Honda Dio 125 X Edition (123.9cc)',
    type: 'Scooter',
    registration: 'KL-07-RX-1250',
    tankCapacityL: 5.3,
    mileageKmL: 48,
    odometerKm: 3200,
    serviceIntervalKm: 4000,
    lastServiceKm: 1000,
    lastServiceDate: '2026-08-15',
    insuranceExpiry: '2027-08-14',
    pucExpiry: '2027-02-10',
    rcExpiry: '2040-08-14',
    isActive: true,
  },
];

export const DEFAULT_SERVICE_ITEMS: ServiceItem[] = [
  {
    id: 'srv_oil_4000',
    vehicleId: 'veh_dio_125_x',
    title: 'Engine Oil & Strainer Check',
    dueOdometerKm: 4000,
    dueDate: '2027-01-15',
    completed: false,
    notes: 'Use 10W-30 MA/MB grade scooter engine oil',
  },
  {
    id: 'srv_brake_pad',
    vehicleId: 'veh_dio_125_x',
    title: 'Front Disc Pad & Rear Brake Inspection',
    dueOdometerKm: 5000,
    dueDate: '2027-03-01',
    completed: false,
  },
];

export const DEFAULT_CONTACTS: EmergencyContact[] = [
  {
    id: 'cnt_highway_patrol',
    name: 'Kerala Highway Alert Desk',
    relation: 'Road Assistance',
    phone: '112',
    isQuickDial: true,
  },
];

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or restricted
  }
}

export const storageRepo = {
  KEYS,
  getOnboarded: () => loadJson<boolean>(KEYS.ONBOARDED, false),
  setOnboarded: (v: boolean) => saveJson(KEYS.ONBOARDED, v),

  getSettings: () => ({ ...DEFAULT_SETTINGS, ...loadJson<Partial<AppSettings>>(KEYS.SETTINGS, {}) }),
  saveSettings: (s: AppSettings) => saveJson(KEYS.SETTINGS, s),

  getTheme: () => ({ ...DEFAULT_THEME_CONFIG, ...loadJson<Partial<ThemeConfig>>(KEYS.THEME, {}) }),
  saveTheme: (t: ThemeConfig) => saveJson(KEYS.THEME, t),

  getWidgets: () => loadJson<CockpitWidgetItem[]>(KEYS.WIDGETS, DEFAULT_WIDGETS),
  saveWidgets: (w: CockpitWidgetItem[]) => saveJson(KEYS.WIDGETS, w),

  getVehicles: () => loadJson<Vehicle[]>(KEYS.VEHICLES, DEFAULT_VEHICLES),
  saveVehicles: (v: Vehicle[]) => saveJson(KEYS.VEHICLES, v),

  getFuelLogs: () => loadJson<FuelLog[]>(KEYS.FUEL_LOGS, []),
  saveFuelLogs: (logs: FuelLog[]) => saveJson(KEYS.FUEL_LOGS, logs),

  getServiceItems: () => loadJson<ServiceItem[]>(KEYS.SERVICE_ITEMS, DEFAULT_SERVICE_ITEMS),
  saveServiceItems: (items: ServiceItem[]) => saveJson(KEYS.SERVICE_ITEMS, items),

  getRides: () => loadJson<RideRecord[]>(KEYS.RIDES, []),
  saveRides: (rides: RideRecord[]) => saveJson(KEYS.RIDES, rides),

  getHazards: () => loadJson<HazardReport[]>(KEYS.HAZARDS, []),
  saveHazards: (hazards: HazardReport[]) => saveJson(KEYS.HAZARDS, hazards),

  getCorrections: () => loadJson<CameraCorrection[]>(KEYS.CORRECTIONS, []),
  saveCorrections: (corr: CameraCorrection[]) => saveJson(KEYS.CORRECTIONS, corr),

  getContacts: () => loadJson<EmergencyContact[]>(KEYS.CONTACTS, DEFAULT_CONTACTS),
  saveContacts: (contacts: EmergencyContact[]) => saveJson(KEYS.CONTACTS, contacts),

  getFavStations: () => loadJson<NearbyServiceItem[]>(KEYS.FAV_STATIONS, []),
  saveFavStations: (stations: NearbyServiceItem[]) => saveJson(KEYS.FAV_STATIONS, stations),
};

export function estimateLocalStorageUsageBytes(): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [label, key] of Object.entries(KEYS)) {
    const val = localStorage.getItem(key) ?? '';
    result[label] = new Blob([val]).size;
  }
  return result;
}

export function clearAppStorageExceptCameras(): void {
  for (const key of Object.values(KEYS)) {
    if (key !== KEYS.CAMERA_META) {
      localStorage.removeItem(key);
    }
  }
}

export function exportAllDataBundle(): string {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'RIDER X',
    settings: storageRepo.getSettings(),
    theme: storageRepo.getTheme(),
    widgets: storageRepo.getWidgets(),
    vehicles: storageRepo.getVehicles(),
    fuelLogs: storageRepo.getFuelLogs(),
    serviceItems: storageRepo.getServiceItems(),
    rides: storageRepo.getRides(),
    hazards: storageRepo.getHazards(),
    cameraCorrections: storageRepo.getCorrections(),
    emergencyContacts: storageRepo.getContacts(),
    favouriteStations: storageRepo.getFavStations(),
  };
  return JSON.stringify(payload, null, 2);
}
