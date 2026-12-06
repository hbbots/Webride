import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Activity,
  AlertTriangle,
  Camera,
  Crosshair,
  Layers,
  Map as MapIcon,
  Minus,
  Mountain,
  Navigation2,
  Plus,
} from 'lucide-react';
import { useGmpStatus } from '../context/GmpStatusContext';
import {
  GeoTelemetry,
  HazardReport,
  KeralaCamera,
  NearbyServiceItem,
  RouteOption,
} from '../types/rider';
import {
  formatDistance,
  haversineKm,
  headingToCardinal,
  KOCHI_PREVIEW_COORDS,
} from '../utils/geo';
import { RiderXBikeLogo } from './RiderXBikeLogo';

export interface GoogleTrafficMapProps {
  telemetry: GeoTelemetry;
  cameras: KeralaCamera[];
  showCameras: boolean;
  hazards: HazardReport[];
  showHazards: boolean;
  routes: RouteOption[];
  selectedRouteIndex: number;
  onSelectRoute?: (index: number) => void;
  nearbyServices?: NearbyServiceItem[];
  tripBreadcrumbs?: [number, number][];
  isLightTheme?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  heightClass?: string;
  nearestCameraInfo?: { camera: KeralaCamera; distanceKm: number } | null;
  camerasOnRouteCount?: number;
}

type GMapViewMode = 'roadmap' | 'hybrid' | 'terrain';

interface PopupInfo {
  lat: number;
  lng: number;
  badge?: string;
  badgeColor?: string;
  title: string;
  lines: string[];
}

/**
 * Manages the Google Maps TrafficLayer imperatively via useRef.
 */
const TrafficLayerOverlay: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    trafficLayerRef.current.setMap(enabled ? map : null);
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, mapsLib, enabled]);

  return null;
};

/**
 * Handles camera follow, manual recenter, 3D tilt, zoom controls, and route bounds.
 */
const CameraController: React.FC<{
  lat: number;
  lng: number;
  headingDeg: number | null;
  isLocked: boolean;
  followRider: boolean;
  is3DTilt: boolean;
  recenterNonce: number;
  zoomDeltaNonce: number;
  zoomDeltaDir: 1 | -1;
  routes: RouteOption[];
  selectedRouteIndex: number;
}> = ({
  lat,
  lng,
  headingDeg,
  isLocked,
  followRider,
  is3DTilt,
  recenterNonce,
  zoomDeltaNonce,
  zoomDeltaDir,
  routes,
  selectedRouteIndex,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  const routeKey = useMemo(() => {
    const r = routes[selectedRouteIndex];
    if (!r || r.coordinates.length < 2) return '';
    const first = r.coordinates[0];
    const last = r.coordinates[r.coordinates.length - 1];
    return `${r.id}:${r.coordinates.length}:${first[0].toFixed(4)},${first[1].toFixed(4)}->${last[0].toFixed(4)},${last[1].toFixed(4)}`;
  }, [routes, selectedRouteIndex]);

  const lastFittedRouteKeyRef = useRef<string>('');
  const routesRef = useRef(routes);
  routesRef.current = routes;
  const selectedIdxRef = useRef(selectedRouteIndex);
  selectedIdxRef.current = selectedRouteIndex;

  useEffect(() => {
    if (!map) return;
    if (followRider && isLocked) {
      map.panTo({ lat, lng });
      if (is3DTilt && headingDeg !== null) {
        map.setHeading(headingDeg);
      }
    }
  }, [map, lat, lng, headingDeg, isLocked, followRider, is3DTilt]);

  useEffect(() => {
    if (!map) return;
    map.setTilt(is3DTilt ? 45 : 0);
    if (!is3DTilt) {
      map.setHeading(0);
    }
  }, [map, is3DTilt]);

  useEffect(() => {
    if (!map || recenterNonce === 0) return;
    map.panTo({ lat, lng });
    map.setZoom(15);
  }, [map, recenterNonce, lat, lng]);

  useEffect(() => {
    if (!map || zoomDeltaNonce === 0) return;
    const current = map.getZoom() ?? 13;
    map.setZoom(Math.max(3, Math.min(20, current + zoomDeltaDir)));
  }, [map, zoomDeltaNonce, zoomDeltaDir]);

  useEffect(() => {
    if (!map || !coreLib || !routeKey) return;
    if (lastFittedRouteKeyRef.current === routeKey) return;
    const activeRoute = routesRef.current[selectedIdxRef.current];
    if (!activeRoute || activeRoute.coordinates.length < 2) return;
    if (!followRider || !isLocked) {
      const bounds = new coreLib.LatLngBounds();
      for (const [ptLat, ptLng] of activeRoute.coordinates) {
        bounds.extend({ lat: ptLat, lng: ptLng });
      }
      map.fitBounds(bounds, 52);
      lastFittedRouteKeyRef.current = routeKey;
    }
  }, [map, coreLib, routeKey, followRider, isLocked]);

  return null;
};

/**
 * Manages GPS accuracy circle, dual-layer neon route polylines, and trip breadcrumbs.
 */
const VectorOverlays: React.FC<{
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  isLocked: boolean;
  routes: RouteOption[];
  selectedRouteIndex: number;
  onSelectRoute?: (idx: number) => void;
  tripBreadcrumbs: [number, number][];
}> = ({
  lat,
  lng,
  accuracyM,
  isLocked,
  routes,
  selectedRouteIndex,
  onSelectRoute,
  tripBreadcrumbs,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const breadcrumbPolylineRef = useRef<google.maps.Polyline | null>(null);
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null);
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  const routesSignature = useMemo(
    () =>
      routes
        .map(
          (r) =>
            `${r.id}:${r.coordinates.length}:${r.coordinates[0]?.[0]?.toFixed(4) ?? 0}`
        )
        .join('|'),
    [routes]
  );

  const breadcrumbsSignature = useMemo(() => {
    if (tripBreadcrumbs.length < 2) return '';
    const last = tripBreadcrumbs[tripBreadcrumbs.length - 1];
    return `${tripBreadcrumbs.length}:${last[0].toFixed(5)},${last[1].toFixed(5)}`;
  }, [tripBreadcrumbs]);

  // Dual-layer glowing route polylines
  useEffect(() => {
    for (const poly of routePolylinesRef.current) {
      poly.setMap(null);
    }
    routePolylinesRef.current = [];
    if (!map || !mapsLib || routes.length === 0) return;

    const created: google.maps.Polyline[] = [];
    routes.forEach((r, idx) => {
      if (r.coordinates.length < 2) return;
      const isSelected = idx === selectedRouteIndex;
      const path = r.coordinates.map(([pLat, pLng]) => ({ lat: pLat, lng: pLng }));

      if (isSelected) {
        const glow = new mapsLib.Polyline({
          map,
          path,
          strokeColor: '#00e5ff',
          strokeOpacity: 0.25,
          strokeWeight: 14,
          zIndex: 18,
          clickable: false,
        });
        created.push(glow);
      }

      const poly = new mapsLib.Polyline({
        map,
        path,
        strokeColor: isSelected ? '#00e5ff' : '#64748b',
        strokeOpacity: isSelected ? 0.98 : 0.55,
        strokeWeight: isSelected ? 5 : 4,
        zIndex: isSelected ? 22 : 10,
        clickable: true,
      });
      poly.addListener('click', () => {
        onSelectRouteRef.current?.(idx);
      });
      created.push(poly);
    });
    routePolylinesRef.current = created;

    return () => {
      for (const poly of created) {
        poly.setMap(null);
      }
      routePolylinesRef.current = [];
    };
  }, [map, mapsLib, routesSignature, selectedRouteIndex]);

  // Trip breadcrumbs polyline
  useEffect(() => {
    breadcrumbPolylineRef.current?.setMap(null);
    breadcrumbPolylineRef.current = null;
    if (!map || !mapsLib || tripBreadcrumbs.length < 2) return;

    const crumbPoly = new mapsLib.Polyline({
      map,
      path: tripBreadcrumbs.map(([pLat, pLng]) => ({ lat: pLat, lng: pLng })),
      strokeColor: '#10b981',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      zIndex: 16,
    });
    breadcrumbPolylineRef.current = crumbPoly;

    return () => {
      crumbPoly.setMap(null);
      breadcrumbPolylineRef.current = null;
    };
  }, [map, mapsLib, breadcrumbsSignature]);

  // GPS Accuracy Circle
  useEffect(() => {
    accuracyCircleRef.current?.setMap(null);
    accuracyCircleRef.current = null;
    if (
      !map ||
      !mapsLib ||
      !isLocked ||
      lat === null ||
      lng === null ||
      !accuracyM ||
      accuracyM >= 1000
    ) {
      return;
    }

    const circle = new mapsLib.Circle({
      map,
      center: { lat, lng },
      radius: accuracyM,
      strokeColor: '#00e5ff',
      strokeOpacity: 0.45,
      strokeWeight: 1,
      fillColor: '#00e5ff',
      fillOpacity: 0.1,
      clickable: false,
    });
    accuracyCircleRef.current = circle;

    return () => {
      circle.setMap(null);
      accuracyCircleRef.current = null;
    };
  }, [map, mapsLib, isLocked, lat, lng, accuracyM]);

  return null;
};

export const GoogleTrafficMap: React.FC<GoogleTrafficMapProps> = ({
  telemetry,
  cameras,
  showCameras,
  hazards,
  showHazards,
  routes,
  selectedRouteIndex,
  onSelectRoute,
  nearbyServices = [],
  tripBreadcrumbs = [],
  isLightTheme = false,
  onMapClick,
  heightClass = 'h-[360px] lg:h-[480px]',
  nearestCameraInfo,
  camerasOnRouteCount = 0,
}) => {
  const { trafficEnabled, setTrafficEnabled } = useGmpStatus();
  const apiStatus = useApiLoadingStatus();
  const [followRider, setFollowRider] = useState(true);
  const [is3DTilt, setIs3DTilt] = useState(false);
  const [viewMode, setViewMode] = useState<GMapViewMode>('roadmap');
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [zoomDelta, setZoomDelta] = useState<{ nonce: number; dir: 1 | -1 }>({
    nonce: 0,
    dir: 1,
  });
  const [popup, setPopup] = useState<PopupInfo | null>(null);

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  // Notify top-level quota/auth listener if Google Maps script reports AUTH_FAILURE or FAILED
  useEffect(() => {
    if (
      apiStatus === APILoadingStatus.AUTH_FAILURE ||
      apiStatus === APILoadingStatus.FAILED
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [apiStatus]);

  const isLocked =
    telemetry.status === 'locked' && telemetry.lat !== null && telemetry.lng !== null;
  const centerLat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
  const centerLng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;

  const visibleCameras = useMemo(() => {
    if (!showCameras || cameras.length === 0) return [];
    const sorted = [...cameras]
      .map((c) => ({
        cam: c,
        dist: haversineKm(centerLat, centerLng, c.lat, c.lng),
      }))
      .sort((a, b) => a.dist - b.dist);
    return sorted.slice(0, 150).map((s) => s.cam);
  }, [cameras, showCameras, centerLat, centerLng]);

  const activeHazards = useMemo(
    () => (showHazards ? hazards.filter((h) => !h.expired) : []),
    [hazards, showHazards]
  );

  const activeRoute = routes[selectedRouteIndex];
  const destinationCoords =
    activeRoute && activeRoute.coordinates.length > 1
      ? activeRoute.coordinates[activeRoute.coordinates.length - 1]
      : null;

  const glassStyle: React.CSSProperties = {
    backgroundColor: isLightTheme
      ? 'rgba(255, 255, 255, 0.86)'
      : 'rgba(7, 12, 24, 0.82)',
    borderColor: isLightTheme
      ? 'rgba(15, 23, 42, 0.14)'
      : 'rgba(255, 255, 255, 0.12)',
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border shadow-2xl ${heightClass}`}
      style={{
        borderColor: 'var(--rx-border)',
        backgroundColor: isLightTheme ? '#e2e8f0' : '#050810',
      }}
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        colorScheme={isLightTheme ? 'LIGHT' : 'DARK'}
        mapTypeId={viewMode}
        defaultCenter={{ lat: centerLat, lng: centerLng }}
        defaultZoom={13}
        gestureHandling="greedy"
        disableDefaultUI={true}
        className="w-full h-full"
        onDragstart={() => setFollowRider(false)}
        onClick={(ev) => {
          setPopup(null);
          const ll = ev.detail.latLng;
          if (ll && onMapClickRef.current) {
            onMapClickRef.current(ll.lat, ll.lng);
          }
        }}
      >
        <TrafficLayerOverlay enabled={trafficEnabled} />

        <CameraController
          lat={centerLat}
          lng={centerLng}
          headingDeg={telemetry.headingDeg}
          isLocked={isLocked}
          followRider={followRider}
          is3DTilt={is3DTilt}
          recenterNonce={recenterNonce}
          zoomDeltaNonce={zoomDelta.nonce}
          zoomDeltaDir={zoomDelta.dir}
          routes={routes}
          selectedRouteIndex={selectedRouteIndex}
        />

        <VectorOverlays
          lat={telemetry.lat}
          lng={telemetry.lng}
          accuracyM={telemetry.accuracyM}
          isLocked={isLocked}
          routes={routes}
          selectedRouteIndex={selectedRouteIndex}
          onSelectRoute={onSelectRoute}
          tripBreadcrumbs={tripBreadcrumbs}
        />

        {/* Live Rider Bike Navigation Marker or Kochi Preview Bike Marker */}
        <AdvancedMarker
          position={{ lat: centerLat, lng: centerLng }}
          anchorLeft="50%"
          anchorTop="50%"
          title={isLocked ? 'Your Live GPS Position' : 'Kochi Preview Center'}
          zIndex={100}
          onClick={() =>
            setPopup({
              lat: centerLat,
              lng: centerLng,
              badge: isLocked ? 'LIVE GPS' : 'PREVIEW',
              badgeColor: isLocked ? '#00e5ff' : '#f59e0b',
              title: isLocked ? 'Your Live Position' : 'Kochi Preview Center',
              lines: [
                isLocked
                  ? `GPS Accuracy: ±${telemetry.accuracyM ?? '?'} m`
                  : 'Waiting for live GPS lock',
              ],
            })
          }
        >
          <div className="relative flex items-center justify-center" style={{ width: 44, height: 44 }}>
            {isLocked && telemetry.headingDeg !== null && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  transform: `rotate(${telemetry.headingDeg}deg)`,
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    width: 0,
                    height: 0,
                    margin: '0 auto',
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderBottom: '8px solid #00e5ff',
                    filter: 'drop-shadow(0 0 4px rgba(0, 229, 255, 0.95))',
                  }}
                />
              </div>
            )}
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                backgroundColor: isLocked ? '#071324' : '#1f1608',
                border: isLocked ? '2.5px solid #00e5ff' : '2.5px solid #f59e0b',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isLocked
                  ? '0 0 18px rgba(0, 229, 255, 0.95), inset 0 0 8px rgba(0, 229, 255, 0.35)'
                  : '0 0 14px rgba(245, 158, 11, 0.8)',
              }}
            >
              <RiderXBikeLogo className="w-5 h-4 text-white" />
            </div>
          </div>
        </AdvancedMarker>

        {/* Active Route Destination Pin */}
        {destinationCoords && activeRoute && (
          <AdvancedMarker
            position={{ lat: destinationCoords[0], lng: destinationCoords[1] }}
            title="Route Destination"
            zIndex={90}
            onClick={() =>
              setPopup({
                lat: destinationCoords[0],
                lng: destinationCoords[1],
                badge: 'DESTINATION',
                badgeColor: '#ef4444',
                title: 'Route Destination',
                lines: [
                  `${activeRoute.distanceKm.toFixed(1)} km · ${activeRoute.durationMin} min ETA`,
                ],
              })
            }
          >
            <Pin background="#ef4444" borderColor="#ffffff" glyphColor="#ffffff" scale={1.15} />
          </AdvancedMarker>
        )}

        {/* Kerala AI Camera Markers */}
        {visibleCameras.map((cam) => {
          const color =
            cam.category === 'SVDS'
              ? '#ef4444'
              : cam.category === 'PVDS'
                ? '#f59e0b'
                : cam.category === 'AI Camera'
                  ? '#a855f7'
                  : '#38bdf8';
          const isNearest = nearestCameraInfo?.camera.id === cam.id;
          return (
            <AdvancedMarker
              key={cam.id}
              position={{ lat: cam.lat, lng: cam.lng }}
              anchorLeft="50%"
              anchorTop="50%"
              title={`${cam.location} (${cam.category})`}
              zIndex={isNearest ? 80 : 40}
              onClick={() =>
                setPopup({
                  lat: cam.lat,
                  lng: cam.lng,
                  badge: cam.category,
                  badgeColor: color,
                  title: cam.location,
                  lines: [
                    `District: ${cam.district} · Type: ${cam.rawType}`,
                    `Dataset ID: ${cam.uniqueId}`,
                  ],
                })
              }
            >
              <div className="relative flex items-center justify-center">
                {isNearest && (
                  <span
                    className="absolute rounded-full animate-ping"
                    style={{
                      width: 28,
                      height: 28,
                      backgroundColor: color,
                      opacity: 0.35,
                    }}
                  />
                )}
                <div
                  style={{
                    width: isNearest ? 18 : 11,
                    height: isNearest ? 18 : 11,
                    borderRadius: '50%',
                    backgroundColor: color,
                    border: isNearest ? '2.5px solid #ffffff' : '1.5px solid #050810',
                    boxShadow: isNearest
                      ? `0 0 12px ${color}`
                      : '0 1px 4px rgba(0,0,0,0.65)',
                  }}
                />
              </div>
            </AdvancedMarker>
          );
        })}

        {/* Active Community Hazard Markers */}
        {activeHazards.map((h) => {
          const col =
            h.severity === 'high' ? '#ef4444' : h.severity === 'medium' ? '#f59e0b' : '#38bdf8';
          return (
            <AdvancedMarker
              key={h.id}
              position={{ lat: h.lat, lng: h.lng }}
              anchorLeft="50%"
              anchorTop="50%"
              title={`${h.category}: ${h.title}`}
              zIndex={70}
              onClick={() =>
                setPopup({
                  lat: h.lat,
                  lng: h.lng,
                  badge: h.category.toUpperCase(),
                  badgeColor: col,
                  title: h.title,
                  lines: [
                    `${h.district} · ${h.confirmations} confirmations`,
                    h.description || 'Community hazard report',
                  ],
                })
              }
            >
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  backgroundColor: col,
                  border: '2px solid #ffffff',
                  boxShadow: `0 0 10px ${col}`,
                }}
              />
            </AdvancedMarker>
          );
        })}

        {/* Nearby Road Services Markers (when supplied by parent view) */}
        {nearbyServices.slice(0, 30).map((s) => (
          <AdvancedMarker
            key={s.id}
            position={{ lat: s.lat, lng: s.lng }}
            anchorLeft="50%"
            anchorTop="50%"
            title={`${s.name} (${s.category})`}
            zIndex={60}
            onClick={() =>
              setPopup({
                lat: s.lat,
                lng: s.lng,
                badge: s.category.toUpperCase(),
                badgeColor: '#10b981',
                title: s.name,
                lines: [
                  s.address || 'Nearby rider service',
                  s.distanceKm !== undefined ? formatDistance(s.distanceKm) : '',
                ].filter(Boolean),
              })
            }
          >
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                backgroundColor: '#10b981',
                border: '2px solid #ffffff',
                boxShadow: '0 0 8px rgba(16, 185, 129, 0.75)',
              }}
            />
          </AdvancedMarker>
        ))}

        {/* Marker InfoWindow */}
        {popup && (
          <InfoWindow
            position={{ lat: popup.lat, lng: popup.lng }}
            onCloseClick={() => setPopup(null)}
            maxWidth={270}
          >
            <div className="text-slate-900 text-xs space-y-1.5 p-0.5 min-w-[160px]">
              {popup.badge && (
                <span
                  className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold text-white tracking-wide"
                  style={{ backgroundColor: popup.badgeColor ?? '#0f172a' }}
                >
                  {popup.badge}
                </span>
              )}
              <div className="font-bold text-sm leading-snug">{popup.title}</div>
              {popup.lines.map((line, i) => (
                <div key={i} className="text-slate-600 leading-tight">
                  {line}
                </div>
              ))}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Atmospheric Top/Bottom Edge Scrims & Corner Reticles */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-20"
        style={{
          background: isLightTheme
            ? 'linear-gradient(to bottom, rgba(241,245,249,0.55), transparent)'
            : 'linear-gradient(to bottom, rgba(5,8,16,0.72), transparent)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
        style={{
          background: isLightTheme
            ? 'linear-gradient(to top, rgba(241,245,249,0.55), transparent)'
            : 'linear-gradient(to top, rgba(5,8,16,0.75), transparent)',
        }}
      />
      <div
        className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 rounded-tl-sm opacity-60"
        style={{ borderColor: 'var(--rx-accent)' }}
      />
      <div
        className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 rounded-tr-sm opacity-60"
        style={{ borderColor: 'var(--rx-accent)' }}
      />

      {/* Top HUD Overlay: Active Turn Banner & Telemetry Strip */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col gap-2">
        {activeRoute && activeRoute.steps.length > 0 && (
          <div
            className="pointer-events-auto rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-xl backdrop-blur-xl border"
            style={{
              ...glassStyle,
              borderColor: 'var(--rx-accent)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'rgba(0, 229, 255, 0.14)',
                  borderColor: 'rgba(0, 229, 255, 0.4)',
                }}
              >
                <Navigation2 className="w-5 h-5" style={{ color: 'var(--rx-accent)' }} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeRoute.steps[0].instruction}</div>
                <div
                  className="text-xs font-mono-telemetry flex flex-wrap items-center gap-2"
                  style={{ color: 'var(--rx-muted)' }}
                >
                  <span className="font-bold" style={{ color: 'var(--rx-accent)' }}>
                    {activeRoute.distanceKm.toFixed(1)} km
                  </span>
                  <span>·</span>
                  <span>{activeRoute.durationMin} min ETA</span>
                  {camerasOnRouteCount > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-purple-400 font-semibold">
                        {camerasOnRouteCount} cam on route
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Live Telemetry & Speed/Heading Strip */}
          <div className="flex items-center gap-2">
            <div
              className="pointer-events-auto rounded-xl px-3 py-1.5 text-[11px] font-mono-telemetry font-semibold flex items-center gap-2.5 backdrop-blur-xl border shadow-lg"
              style={glassStyle}
            >
              {isLocked ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span>
                    {telemetry.speedKmh !== null ? `${Math.round(telemetry.speedKmh)} km/h` : 'GPS'}
                  </span>
                  <span className="opacity-40">|</span>
                  <span>{headingToCardinal(telemetry.headingDeg)}</span>
                  <span className="opacity-40">|</span>
                  <span style={{ color: 'var(--rx-muted)' }}>±{telemetry.accuracyM ?? '?'}m</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                  <span className="text-amber-400 font-bold">
                    {telemetry.status === 'denied' ? 'GPS DENIED' : 'ACQUIRING GPS'}
                  </span>
                  <span className="opacity-40">·</span>
                  <span style={{ color: 'var(--rx-muted)' }}>Kochi Preview</span>
                </>
              )}
            </div>

            {activeHazards.length > 0 && (
              <div
                className="pointer-events-auto rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5 backdrop-blur-xl border shadow-lg"
                style={glassStyle}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono-telemetry font-semibold">{activeHazards.length}</span>
              </div>
            )}
          </div>

          {nearestCameraInfo && (
            <div
              className="pointer-events-auto rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 backdrop-blur-xl border shadow-lg"
              style={glassStyle}
            >
              <Camera className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="font-semibold truncate max-w-[160px]">
                {nearestCameraInfo.camera.location}
              </span>
              <span
                className="font-mono-telemetry font-bold"
                style={{ color: 'var(--rx-accent)' }}
              >
                {formatDistance(nearestCameraInfo.distanceKm)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Left: Map Layer Switcher & Live Traffic Toggle */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2 max-w-[calc(100%-74px)]">
        <div
          className="inline-flex items-center p-1 rounded-xl backdrop-blur-xl border shadow-lg"
          style={glassStyle}
        >
          {(
            [
              { id: 'roadmap', label: 'Map', icon: MapIcon },
              { id: 'hybrid', label: 'Satellite', icon: Layers },
              { id: 'terrain', label: 'Terrain', icon: Mountain },
            ] as Array<{
              id: GMapViewMode;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }>
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                style={
                  active
                    ? { backgroundColor: 'var(--rx-accent)', color: '#050810' }
                    : { color: 'var(--rx-muted)' }
                }
                title={`Switch to ${mode.label} view`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{mode.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setTrafficEnabled(!trafficEnabled)}
          className="min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-lg backdrop-blur-xl border transition-colors"
          style={{
            ...glassStyle,
            borderColor: trafficEnabled ? 'rgba(34, 197, 94, 0.55)' : glassStyle.borderColor,
            color: trafficEnabled ? 'var(--rx-text)' : 'var(--rx-muted)',
          }}
          title="Toggle live Google Maps traffic layer"
        >
          <Activity
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: trafficEnabled ? '#22c55e' : 'var(--rx-muted)' }}
          />
          <span>{trafficEnabled ? 'Live Traffic' : 'Traffic Off'}</span>
          {trafficEnabled && (
            <span className="hidden md:inline-flex items-center gap-1 pl-1.5 border-l border-white/15">
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Fast" />
              <span className="w-2 h-2 rounded-full bg-amber-500" title="Slow" />
              <span className="w-2 h-2 rounded-full bg-red-600" title="Heavy" />
            </span>
          )}
        </button>
      </div>

      {/* Bottom Right Custom Cockpit Navigation Control Rail */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col items-center gap-2">
        <div
          className="flex flex-col rounded-xl overflow-hidden border shadow-lg backdrop-blur-xl"
          style={glassStyle}
        >
          <button
            type="button"
            onClick={() => setZoomDelta((z) => ({ nonce: z.nonce + 1, dir: 1 }))}
            className="min-h-[40px] min-w-[44px] flex items-center justify-center border-b transition-colors hover:opacity-80"
            style={{ borderColor: glassStyle.borderColor }}
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomDelta((z) => ({ nonce: z.nonce + 1, dir: -1 }))}
            className="min-h-[40px] min-w-[44px] flex items-center justify-center transition-colors hover:opacity-80"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIs3DTilt((t) => !t)}
          className="min-h-[40px] min-w-[44px] rounded-xl border flex items-center justify-center text-xs font-mono-telemetry font-bold shadow-lg backdrop-blur-xl transition-colors"
          style={{
            backgroundColor: is3DTilt
              ? 'var(--rx-accent)'
              : glassStyle.backgroundColor,
            borderColor: is3DTilt ? 'var(--rx-accent)' : glassStyle.borderColor,
            color: is3DTilt ? '#050810' : 'var(--rx-text)',
          }}
          title="Toggle 3D angled cockpit map perspective"
          aria-label="Toggle 3D angled map perspective"
        >
          {is3DTilt ? '3D' : '2D'}
        </button>

        <button
          type="button"
          onClick={() => {
            setFollowRider(true);
            setRecenterNonce((n) => n + 1);
          }}
          className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shadow-lg backdrop-blur-xl transition-colors"
          style={{
            ...glassStyle,
            borderColor: followRider ? 'var(--rx-accent)' : glassStyle.borderColor,
          }}
          title="Recenter on bike"
          aria-label="Recenter on bike"
        >
          <Crosshair
            className="w-5 h-5"
            style={{ color: followRider ? 'var(--rx-accent)' : 'var(--rx-text)' }}
          />
        </button>
      </div>
    </div>
  );
};
