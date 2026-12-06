import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Camera, AlertTriangle, Navigation2 } from 'lucide-react';
import { useGmpStatus } from '../context/GmpStatusContext';
import { GoogleTrafficMap } from './GoogleTrafficMap';
import {
  GeoTelemetry,
  HazardReport,
  KeralaCamera,
  NearbyServiceItem,
  RouteOption,
} from '../types/rider';
import { formatDistance, haversineKm, KOCHI_PREVIEW_COORDS } from '../utils/geo';

interface LiveCockpitMapProps {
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

export const LiveCockpitMap: React.FC<LiveCockpitMapProps> = (props) => {
  const { googleMapsActive, quotaExceeded } = useGmpStatus();

  if (googleMapsActive && !quotaExceeded) {
    return <GoogleTrafficMap {...props} />;
  }

  return <LeafletFallbackMap {...props} />;
};

const LeafletFallbackMap: React.FC<LiveCockpitMapProps> = ({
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layersRef = useRef<{
    rider: L.LayerGroup;
    routes: L.LayerGroup;
    cameras: L.LayerGroup;
    hazards: L.LayerGroup;
    services: L.LayerGroup;
    breadcrumbs: L.LayerGroup;
  } | null>(null);

  const [followRider, setFollowRider] = useState(true);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const centerLat = telemetry.lat ?? KOCHI_PREVIEW_COORDS.lat;
  const centerLng = telemetry.lng ?? KOCHI_PREVIEW_COORDS.lng;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const rider = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);
    const camGroup = L.layerGroup().addTo(map);
    const hazGroup = L.layerGroup().addTo(map);
    const svcGroup = L.layerGroup().addTo(map);
    const crumbGroup = L.layerGroup().addTo(map);

    map.on('dragstart', () => setFollowRider(false));
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    tileLayerRef.current = tiles;
    layersRef.current = {
      rider,
      routes: routeGroup,
      cameras: camGroup,
      hazards: hazGroup,
      services: svcGroup,
      breadcrumbs: crumbGroup,
    };

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Dark/light styling is handled via .rx-map-dark CSS filter on the tile pane without reloading tiles

  // Update rider marker & center
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.rider.clearLayers();
    const isLocked = telemetry.status === 'locked' && telemetry.lat !== null && telemetry.lng !== null;

    const createBikeDivIcon = (locked: boolean) => {
      const borderColor = locked ? '#00e5ff' : '#f59e0b';
      const bg = locked ? '#071324' : '#1f1608';
      const glow = locked
        ? '0 0 16px rgba(0, 229, 255, 0.9)'
        : '0 0 12px rgba(245, 158, 11, 0.75)';
      const html = `<div style="width:36px;height:36px;border-radius:50%;background:${bg};border:2.5px solid ${borderColor};box-shadow:${glow};display:flex;align-items:center;justify-content:center;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 28" width="22" height="18" fill="none">
          <circle cx="8.5" cy="20.5" r="4.75" stroke="#ffffff" stroke-width="2.2"/>
          <circle cx="27.5" cy="20.5" r="4.75" stroke="#ffffff" stroke-width="2.2"/>
          <circle cx="8.5" cy="20.5" r="1.6" fill="${borderColor}"/>
          <circle cx="27.5" cy="20.5" r="1.6" fill="${borderColor}"/>
          <path d="M8.5 20.5 L15.5 18.5 L19.5 14" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M5.5 13 L12.5 13.5 L16 10.5 L22.5 10.5 L25.5 14" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M27.5 20.5 L23 8.5 L20 7.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M24 9.5 L27.5 11.5" stroke="${borderColor}" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      </div>`;
      return L.divIcon({
        html,
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
    };

    if (isLocked && telemetry.lat !== null && telemetry.lng !== null) {
      if (telemetry.accuracyM && telemetry.accuracyM < 1000) {
        L.circle([telemetry.lat, telemetry.lng], {
          radius: telemetry.accuracyM,
          color: '#00e5ff',
          fillColor: '#00e5ff',
          fillOpacity: 0.1,
          weight: 1,
        }).addTo(layers.rider);
      }

      L.marker([telemetry.lat, telemetry.lng], {
        icon: createBikeDivIcon(true),
      })
        .bindPopup(
          `<strong>Your Live Position</strong><br/>Accuracy: ±${telemetry.accuracyM ?? '?'} m`
        )
        .addTo(layers.rider);

      if (followRider) {
        map.setView([telemetry.lat, telemetry.lng], map.getZoom(), { animate: true });
      }
    } else {
      L.marker([KOCHI_PREVIEW_COORDS.lat, KOCHI_PREVIEW_COORDS.lng], {
        icon: createBikeDivIcon(false),
      })
        .bindPopup('<strong>Kochi Preview Center</strong><br/>Waiting for live GPS lock')
        .addTo(layers.rider);
    }
  }, [telemetry.status, telemetry.lat, telemetry.lng, telemetry.accuracyM, followRider]);

  // Render active & alternative routes
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;
    layers.routes.clearLayers();

    routes.forEach((r, idx) => {
      const isSelected = idx === selectedRouteIndex;
      const poly = L.polyline(r.coordinates, {
        color: isSelected ? '#00e5ff' : '#64748b',
        weight: isSelected ? 6 : 4,
        opacity: isSelected ? 0.95 : 0.55,
        dashArray: isSelected ? undefined : '6 6',
      }).addTo(layers.routes);

      poly.on('click', () => {
        onSelectRoute?.(idx);
      });

      if (isSelected && r.coordinates.length > 1) {
        const dest = r.coordinates[r.coordinates.length - 1];
        L.circleMarker(dest, {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: '#ef4444',
          fillOpacity: 1,
        })
          .bindPopup(`<strong>Destination</strong><br/>${r.distanceKm.toFixed(1)} km · ${r.durationMin} min`)
          .addTo(layers.routes);

        if (!followRider || telemetry.status !== 'locked') {
          map.fitBounds(poly.getBounds(), { padding: [36, 36] });
        }
      }
    });
  }, [routes, selectedRouteIndex, onSelectRoute, followRider, telemetry.status]);

  // Render trip breadcrumbs
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.breadcrumbs.clearLayers();
    if (tripBreadcrumbs.length >= 2) {
      L.polyline(tripBreadcrumbs, {
        color: '#10b981',
        weight: 4,
        opacity: 0.85,
      }).addTo(layers.breadcrumbs);
    }
  }, [tripBreadcrumbs]);

  // Select nearest ~180 cameras to current focus so Leaflet remains fast
  const visibleCameras = useMemo(() => {
    if (!showCameras || cameras.length === 0) return [];
    const sorted = [...cameras]
      .map((c) => ({
        cam: c,
        dist: haversineKm(centerLat, centerLng, c.lat, c.lng),
      }))
      .sort((a, b) => a.dist - b.dist);
    return sorted.slice(0, 180).map((s) => s.cam);
  }, [cameras, showCameras, centerLat, centerLng]);

  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.cameras.clearLayers();

    visibleCameras.forEach((cam) => {
      const color =
        cam.category === 'SVDS'
          ? '#ef4444'
          : cam.category === 'PVDS'
            ? '#f59e0b'
            : cam.category === 'AI Camera'
              ? '#a855f7'
              : '#38bdf8';

      const isNearest = nearestCameraInfo?.camera.id === cam.id;
      L.circleMarker([cam.lat, cam.lng], {
        radius: isNearest ? 9 : 5,
        color: isNearest ? '#ffffff' : color,
        weight: isNearest ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>${cam.location}</strong><br/>` +
            `Type: ${cam.category} (${cam.rawType})<br/>` +
            `District: ${cam.district}<br/>` +
            `ID: ${cam.uniqueId}`
        )
        .addTo(layers.cameras);
    });
  }, [visibleCameras, nearestCameraInfo]);

  // Render hazards
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.hazards.clearLayers();
    if (!showHazards) return;

    hazards
      .filter((h) => !h.expired)
      .forEach((h) => {
        const col = h.severity === 'high' ? '#ef4444' : h.severity === 'medium' ? '#f59e0b' : '#38bdf8';
        L.circleMarker([h.lat, h.lng], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: col,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>${h.category}: ${h.title}</strong><br/>` +
              `${h.district} · ${h.confirmations} confirmations<br/>${h.description}`
          )
          .addTo(layers.hazards);
      });
  }, [hazards, showHazards]);

  // Render nearby services
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.services.clearLayers();
    nearbyServices.slice(0, 30).forEach((s) => {
      L.circleMarker([s.lat, s.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#10b981',
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${s.name}</strong><br/>${s.category}${s.address ? ` · ${s.address}` : ''}`)
        .addTo(layers.services);
    });
  }, [nearbyServices]);

  const activeRoute = routes[selectedRouteIndex];

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border ${heightClass} ${
        isLightTheme ? 'rx-map-light' : 'rx-map-dark'
      }`}
      style={{ borderColor: 'var(--rx-border)' }}
    >
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Top HUD Overlay: Active Turn / GPS Preview / Nearest Camera */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col gap-2">
        {activeRoute && activeRoute.steps.length > 0 && (
          <div className="pointer-events-auto rx-panel rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-lg backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <Navigation2 className="w-5 h-5 shrink-0" style={{ color: 'var(--rx-accent)' }} />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeRoute.steps[0].instruction}</div>
                <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                  {activeRoute.distanceKm.toFixed(1)} km · {activeRoute.durationMin} min ETA
                  {camerasOnRouteCount > 0 ? ` · ${camerasOnRouteCount} Kerala cameras on route` : ''}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {telemetry.status !== 'locked' && (
            <div className="pointer-events-auto rounded-xl bg-amber-500/95 text-slate-950 px-3 py-1.5 text-xs font-bold shadow">
              {telemetry.status === 'denied' ? 'GPS Denied · Preview: Kochi' : 'Acquiring GPS · Preview: Kochi'}
            </div>
          )}

          {nearestCameraInfo && (
            <div className="pointer-events-auto rx-panel rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 shadow">
              <Camera className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="font-semibold truncate max-w-[180px]">
                {nearestCameraInfo.camera.location}
              </span>
              <span className="font-mono-telemetry font-bold" style={{ color: 'var(--rx-accent)' }}>
                {formatDistance(nearestCameraInfo.distanceKm)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Right Recenter Control */}
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
        {hazards.some((h) => !h.expired) && (
          <div className="rx-panel rounded-xl px-2.5 py-1.5 text-xs flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono-telemetry">{hazards.filter((h) => !h.expired).length}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setFollowRider(true);
            mapRef.current?.setView([centerLat, centerLng], 15, { animate: true });
          }}
          className="min-h-[44px] min-w-[44px] rx-panel rounded-xl flex items-center justify-center shadow-lg"
          title="Recenter map"
          aria-label="Recenter map"
        >
          <Crosshair className="w-5 h-5" style={{ color: followRider ? 'var(--rx-accent)' : 'var(--rx-text)' }} />
        </button>
      </div>
    </div>
  );
};
