import React, { useState } from 'react';
import {
  Camera,
  Fuel,
  Hospital,
  MapPin,
  Navigation,
  ParkingCircle,
  Search,
  Shield,
  Star,
  Utensils,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { LiveCockpitMap } from '../components/LiveCockpitMap';
import {
  GeoTelemetry,
  HazardReport,
  KeralaCamera,
  NavDestination,
  NearbyServiceCategory,
  NearbyServiceItem,
  RouteOption,
} from '../types/rider';
import { fetchNearbyServices, fetchOsrmRoutes, searchDestinations } from '../services/navigation';
import { formatDistance, haversineKm, KOCHI_PREVIEW_COORDS } from '../utils/geo';
import { speakText } from '../utils/speech';

interface NavigationViewProps {
  telemetry: GeoTelemetry;
  cameras: KeralaCamera[];
  camerasOnRoute: Array<{ camera: KeralaCamera; distanceToRouteM: number }>;
  hazards: HazardReport[];
  routes: RouteOption[];
  selectedRouteIndex: number;
  destination: NavDestination | null;
  onSetRoutes: (dest: NavDestination | null, routes: RouteOption[]) => void;
  onSelectRoute: (idx: number) => void;
  favStations: NearbyServiceItem[];
  onToggleFavStation: (station: NearbyServiceItem) => void;
  voiceAlertsEnabled: boolean;
  isLightTheme: boolean;
  initialTab?: 'navigate' | 'nearby';
  initialServiceCategory?: NearbyServiceCategory;
}

const SERVICE_CATEGORIES: Array<{
  id: NearbyServiceCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'fuel', label: 'Petrol Pumps', icon: Fuel },
  { id: 'repair', label: '2W Repair', icon: Wrench },
  { id: 'hospital', label: 'Hospitals', icon: Hospital },
  { id: 'restaurant', label: 'Food', icon: Utensils },
  { id: 'parking', label: 'Parking', icon: ParkingCircle },
  { id: 'police', label: 'Police', icon: Shield },
];

export const NavigationView: React.FC<NavigationViewProps> = ({
  telemetry,
  cameras,
  camerasOnRoute,
  hazards,
  routes,
  selectedRouteIndex,
  destination,
  onSetRoutes,
  onSelectRoute,
  favStations,
  onToggleFavStation,
  voiceAlertsEnabled,
  isLightTheme,
  initialTab = 'navigate',
  initialServiceCategory = 'fuel',
}) => {
  const [tab, setTab] = useState<'navigate' | 'nearby'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NavDestination[]>([]);
  const [searching, setSearching] = useState(false);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [serviceCat, setServiceCat] = useState<NearbyServiceCategory>(initialServiceCategory);
  const [services, setServices] = useState<NearbyServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);

  const originLat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
  const originLng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;
  const activeRoute = routes[selectedRouteIndex];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const results = await searchDestinations(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setError('No matching places found in India/Kerala. Try a nearby town or landmark.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const startRouteTo = async (dest: NavDestination) => {
    setRoutingLoading(true);
    setError(null);
    try {
      const found = await fetchOsrmRoutes(originLat, originLng, dest.lat, dest.lng);
      onSetRoutes(dest, found);
      setSearchResults([]);
      if (found[0]?.steps[0]) {
        speakText(
          `Route ready to ${dest.name}. ${found[0].distanceKm.toFixed(1)} kilometers. ${found[0].steps[0].instruction}`,
          voiceAlertsEnabled
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not calculate route.');
    } finally {
      setRoutingLoading(false);
    }
  };

  const loadServices = async (cat: NearbyServiceCategory) => {
    setServiceCat(cat);
    setServicesLoading(true);
    setError(null);
    try {
      const list = await fetchNearbyServices(cat, originLat, originLng, 7000);
      setServices(list);
      if (list.length === 0) {
        setError(`No ${cat} locations found within 7 km on OpenStreetMap.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nearby service lookup failed.');
    } finally {
      setServicesLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">
            {tab === 'navigate' ? 'Turn-by-Turn Navigation' : 'Nearby Road Services'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            {telemetry.status === 'locked'
              ? `Routing from live GPS (${originLat.toFixed(4)}, ${originLng.toFixed(4)})`
              : 'Acquiring GPS · Routing preview from Kochi, Kerala'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl rx-surface-2">
          <button
            type="button"
            onClick={() => setTab('navigate')}
            className="min-h-[44px] px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
            style={
              tab === 'navigate'
                ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                : { color: 'var(--rx-text)' }
            }
          >
            Route Planner
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('nearby');
              if (services.length === 0) loadServices(serviceCat);
            }}
            className="min-h-[44px] px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
            style={
              tab === 'nearby'
                ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                : { color: 'var(--rx-text)' }
            }
          >
            Nearby Services
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-sm text-amber-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Panel: Search / Turn Steps / Services */}
        <div className="lg:col-span-5 space-y-4">
          {tab === 'navigate' ? (
            <>
              <form onSubmit={handleSearch} className="rx-panel rounded-2xl p-4 space-y-3">
                <label className="block text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                  Search Destination (India / Kerala)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g., Munnar, Edappally, Thrissur Swaraj Round"
                    className="flex-1 min-h-[48px] rounded-xl px-3.5 text-sm rx-surface-2 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="min-h-[48px] px-4 rounded-xl font-bold text-sm inline-flex items-center gap-2 shrink-0"
                    style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                  >
                    <Search className="w-4 h-4" />
                    <span>{searching ? '...' : 'Find'}</span>
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <div className="divide-y rounded-xl rx-surface-2 overflow-hidden" style={{ borderColor: 'var(--rx-border)' }}>
                    {searchResults.map((item, idx) => (
                      <button
                        key={`${item.lat}_${item.lng}_${idx}`}
                        type="button"
                        onClick={() => startRouteTo(item)}
                        className="w-full text-left px-3.5 py-3 hover:opacity-90 flex items-start justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{item.name}</div>
                          <div className="text-xs line-clamp-2" style={{ color: 'var(--rx-muted)' }}>
                            {item.displayName}
                          </div>
                        </div>
                        <span className="text-xs font-mono-telemetry shrink-0" style={{ color: 'var(--rx-accent)' }}>
                          {formatDistance(haversineKm(originLat, originLng, item.lat, item.lng))}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {routingLoading && (
                <div className="rx-panel rounded-2xl p-4 text-sm" style={{ color: 'var(--rx-muted)' }}>
                  Calculating OSRM multi-route directions...
                </div>
              )}

              {routes.length > 0 && destination && (
                <div className="rx-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                        Active Destination
                      </div>
                      <div className="text-base font-bold">{destination.name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSetRoutes(null, [])}
                      className="min-h-[40px] min-w-[40px] rounded-xl rx-surface-2 flex items-center justify-center"
                      title="Clear route"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Multi-route switcher */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {routes.map((r, idx) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onSelectRoute(idx)}
                        className="min-h-[48px] text-left rounded-xl p-3 border transition-colors"
                        style={
                          idx === selectedRouteIndex
                            ? {
                                backgroundColor: 'var(--rx-surface-2)',
                                borderColor: 'var(--rx-accent)',
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'var(--rx-border)',
                              }
                        }
                      >
                        <div className="text-sm font-bold font-mono-telemetry">
                          {r.distanceKm.toFixed(1)} km · {r.durationMin} min
                        </div>
                        <div className="text-xs truncate" style={{ color: 'var(--rx-muted)' }}>
                          via {r.summary}
                        </div>
                      </button>
                    ))}
                  </div>

                  {camerasOnRoute.length > 0 && (
                    <div className="rounded-xl rx-surface-2 p-3 text-xs flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <Camera className="w-4 h-4 text-purple-400" />
                        {camerasOnRoute.length} Kerala cameras within 250m of route
                      </span>
                    </div>
                  )}

                  {activeRoute && (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                          Turn-by-Turn Steps ({activeRoute.steps.length})
                        </span>
                        {activeRoute.steps[0] && (
                          <button
                            type="button"
                            onClick={() => speakText(activeRoute.steps[0].instruction, true, 500)}
                            className="inline-flex items-center gap-1 text-xs font-semibold"
                            style={{ color: 'var(--rx-accent)' }}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Speak Next</span>
                          </button>
                        )}
                      </div>
                      {activeRoute.steps.map((s, i) => (
                        <div
                          key={i}
                          className="rx-surface-2 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold">{s.instruction}</div>
                          </div>
                          <div className="font-mono-telemetry text-xs shrink-0" style={{ color: 'var(--rx-muted)' }}>
                            {s.distanceM >= 1000
                              ? `${(s.distanceM / 1000).toFixed(1)} km`
                              : `${s.distanceM} m`}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rx-panel rounded-2xl p-4 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {SERVICE_CATEGORIES.map((c) => {
                  const Icon = c.icon;
                  const active = serviceCat === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => loadServices(c.id)}
                      className="min-h-[52px] rounded-xl px-2 py-2 flex flex-col items-center justify-center gap-1 text-xs font-semibold border transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--rx-accent)', color: '#050810', borderColor: 'var(--rx-accent)' }
                          : { backgroundColor: 'var(--rx-surface-2)', borderColor: 'var(--rx-border)' }
                      }
                    >
                      <Icon className="w-4 h-4" />
                      <span className="truncate max-w-full">{c.label}</span>
                    </button>
                  );
                })}
              </div>

              {servicesLoading ? (
                <div className="py-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
                  Querying OpenStreetMap Overpass API nearby...
                </div>
              ) : services.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
                    Select a service category to search within 7 km via OpenStreetMap Overpass API.
                  </p>
                  <button
                    type="button"
                    onClick={() => loadServices(serviceCat)}
                    className="min-h-[44px] px-4 rounded-xl text-sm font-semibold"
                    style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                  >
                    Scan Nearby {SERVICE_CATEGORIES.find((x) => x.id === serviceCat)?.label}
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {services.map((s) => {
                    const isFav = favStations.some((f) => f.id === s.id);
                    return (
                      <div key={s.id} className="rx-surface-2 rounded-xl p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{s.name}</div>
                          <div className="text-xs truncate" style={{ color: 'var(--rx-muted)' }}>
                            {s.distanceKm !== undefined ? formatDistance(s.distanceKm) : '--'}
                            {s.address ? ` · ${s.address}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {s.category === 'fuel' && (
                            <button
                              type="button"
                              onClick={() => onToggleFavStation(s)}
                              className="min-h-[40px] min-w-[40px] rounded-lg rx-panel flex items-center justify-center"
                              title={isFav ? 'Remove favourite petrol pump' : 'Save favourite petrol pump'}
                            >
                              <Star
                                className="w-4 h-4"
                                style={{ color: isFav ? '#facc15' : 'var(--rx-muted)' }}
                                fill={isFav ? '#facc15' : 'none'}
                              />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setTab('navigate');
                              startRouteTo({
                                name: s.name,
                                displayName: s.address || s.name,
                                lat: s.lat,
                                lng: s.lng,
                              });
                            }}
                            className="min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>Route</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {favStations.length > 0 && (
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--rx-border)' }}>
                  <div className="text-xs font-semibold" style={{ color: 'var(--rx-muted)' }}>
                    Saved Favourite Fuel Stations ({favStations.length})
                  </div>
                  {favStations.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-2 text-xs rx-surface-2 rounded-lg px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        {f.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('navigate');
                          startRouteTo({
                            name: f.name,
                            displayName: f.address || f.name,
                            lat: f.lat,
                            lng: f.lng,
                          });
                        }}
                        className="font-bold shrink-0"
                        style={{ color: 'var(--rx-accent)' }}
                      >
                        Go
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel: Live Map */}
        <div className="lg:col-span-7">
          <LiveCockpitMap
            telemetry={telemetry}
            cameras={cameras}
            showCameras={true}
            hazards={hazards}
            showHazards={true}
            routes={routes}
            selectedRouteIndex={selectedRouteIndex}
            onSelectRoute={onSelectRoute}
            nearbyServices={tab === 'nearby' ? services : []}
            isLightTheme={isLightTheme}
            heightClass="h-[400px] lg:h-[580px]"
            camerasOnRouteCount={camerasOnRoute.length}
          />
        </div>
      </div>
    </div>
  );
};
