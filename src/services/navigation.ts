import {
  NavDestination,
  NearbyServiceCategory,
  NearbyServiceItem,
  RouteOption,
  RouteStep,
  WeatherSnapshot,
} from '../types/rider';
import { haversineKm, KOCHI_PREVIEW_COORDS } from '../utils/geo';

export async function searchDestinations(query: string): Promise<NavDestination[]> {
  const q = query.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    q,
    format: 'jsonv2',
    limit: '7',
    countrycodes: 'in',
    addressdetails: '1',
    viewbox: '74.5,12.9,77.9,8.1',
    bounded: '0',
  });

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Geocoding failed (HTTP ${res.status})`);
  }

  const rows = (await res.json()) as Array<{
    display_name?: string;
    name?: string;
    lat?: string;
    lon?: string;
  }>;

  return rows
    .map((r) => ({
      name: r.name || (r.display_name ? r.display_name.split(',')[0] : q),
      displayName: r.display_name || q,
      lat: Number(r.lat),
      lng: Number(r.lon),
    }))
    .filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng));
}

function formatOsrmInstruction(step: {
  maneuver?: { type?: string; modifier?: string };
  name?: string;
}): string {
  const type = step.maneuver?.type ?? 'continue';
  const mod = step.maneuver?.modifier ? step.maneuver.modifier.replace(/_/g, ' ') : '';
  const road = step.name && step.name.trim() ? ` onto ${step.name}` : '';

  switch (type) {
    case 'depart':
      return `Head ${mod || 'forward'}${road}`;
    case 'arrive':
      return `Arrive at destination${road}`;
    case 'turn':
      return `Turn ${mod}${road}`;
    case 'new name':
      return `Continue${road}`;
    case 'roundabout':
    case 'rotary':
      return `Enter roundabout and take exit${road}`;
    case 'fork':
      return `Keep ${mod || 'right'} at fork${road}`;
    case 'merge':
      return `Merge ${mod}${road}`;
    default:
      return `${type.charAt(0).toUpperCase() + type.slice(1)} ${mod}${road}`.trim();
  }
}

export async function fetchOsrmRoutes(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RouteOption[]> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}` +
    `?alternatives=true&steps=true&overview=full&geometries=geojson`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Routing service returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    code?: string;
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: [number, number][] };
      legs?: Array<{
        summary?: string;
        steps?: Array<{
          distance?: number;
          duration?: number;
          name?: string;
          maneuver?: {
            type?: string;
            modifier?: string;
            location?: [number, number];
          };
        }>;
      }>;
    }>;
  };

  if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('No drivable route found between these coordinates.');
  }

  return data.routes.map((r, idx) => {
    const coords: [number, number][] = (r.geometry?.coordinates ?? []).map(([lon, lat]) => [lat, lon]);
    const leg = r.legs?.[0];
    const steps: RouteStep[] = (leg?.steps ?? []).map((s) => ({
      instruction: formatOsrmInstruction(s),
      distanceM: Math.round(s.distance ?? 0),
      durationS: Math.round(s.duration ?? 0),
      maneuverType: s.maneuver?.type ?? 'continue',
      modifier: s.maneuver?.modifier,
      name: s.name || '',
      location: s.maneuver?.location
        ? [s.maneuver.location[1], s.maneuver.location[0]]
        : [fromLat, fromLng],
    }));

    return {
      id: `route_${idx}`,
      summary: leg?.summary?.trim() || `Route Option ${idx + 1}`,
      distanceKm: (r.distance ?? 0) / 1000,
      durationMin: Math.round((r.duration ?? 0) / 60),
      coordinates: coords,
      steps,
    };
  });
}

function buildOverpassQuery(category: NearbyServiceCategory, lat: number, lng: number, radiusM: number): string {
  const around = `(around:${radiusM},${lat},${lng})`;
  let filter = '';
  switch (category) {
    case 'fuel':
      filter = `node["amenity"="fuel"]${around};way["amenity"="fuel"]${around};`;
      break;
    case 'hospital':
      filter = `node["amenity"~"hospital|clinic"]${around};way["amenity"~"hospital|clinic"]${around};`;
      break;
    case 'repair':
      filter = `node["shop"~"motorcycle|car_repair"]${around};node["craft"="motorcycle_repair"]${around};way["shop"~"motorcycle|car_repair"]${around};`;
      break;
    case 'restaurant':
      filter = `node["amenity"~"restaurant|cafe|fast_food"]${around};`;
      break;
    case 'parking':
      filter = `node["amenity"="parking"]${around};way["amenity"="parking"]${around};`;
      break;
    case 'police':
      filter = `node["amenity"="police"]${around};way["amenity"="police"]${around};`;
      break;
  }
  return `[out:json][timeout:18];(${filter});out center 25;`;
}

export async function fetchNearbyServices(
  category: NearbyServiceCategory,
  lat: number,
  lng: number,
  radiusM = 6000
): Promise<NearbyServiceItem[]> {
  const query = buildOverpassQuery(category, lat, lng, radiusM);
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) {
    throw new Error(`Nearby services API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    elements?: Array<{
      id: number;
      type: string;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }>;
  };

  const items: NearbyServiceItem[] = [];
  for (const el of data.elements ?? []) {
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    if (typeof pLat !== 'number' || typeof pLng !== 'number') continue;

    const tags = el.tags ?? {};
    const name =
      tags.name ||
      tags.brand ||
      tags.operator ||
      `${category.charAt(0).toUpperCase() + category.slice(1)} Point`;
    const addressParts = [tags['addr:street'], tags['addr:city'], tags['addr:district']].filter(Boolean);

    items.push({
      id: `${category}_${el.type}_${el.id}`,
      name,
      category,
      lat: pLat,
      lng: pLng,
      address: addressParts.join(', ') || undefined,
      phone: tags.phone || tags['contact:phone'] || undefined,
      distanceKm: haversineKm(lat, lng, pLat, pLng),
    });
  }

  return items.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code === 45 || code === 48) return 'Fog / Mist';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

function buildRidingAdvisory(rainProb: number, precip: number, windKmh: number, code: number): string {
  if (code >= 95 || precip >= 5 || rainProb >= 75) {
    return 'Heavy rain or thunderstorm risk. Wear full rain gear, watch for waterlogging, and reduce cornering speed.';
  }
  if (windKmh >= 35) {
    return 'Strong crosswinds detected. Maintain steady handlebar grip on open bridges and highways.';
  }
  if (rainProb >= 40 || precip > 0.2) {
    return 'Moderate rain chance. Expect slick road markings and longer braking distances.';
  }
  if (code === 45 || code === 48) {
    return 'Low visibility mist/fog. Keep low-beam headlamp active and maintain extra following gap.';
  }
  return 'Favourable riding conditions. Keep helmet visor clean and monitor traffic ahead.';
}

export async function fetchOpenMeteoWeather(
  lat: number | null,
  lng: number | null,
  locationLabel?: string
): Promise<WeatherSnapshot> {
  const isPreviewFallback = lat === null || lng === null;
  const targetLat = lat ?? KOCHI_PREVIEW_COORDS.lat;
  const targetLng = lng ?? KOCHI_PREVIEW_COORDS.lng;
  const label = isPreviewFallback
    ? KOCHI_PREVIEW_COORDS.label
    : locationLabel || `${targetLat.toFixed(3)}, ${targetLng.toFixed(3)}`;

  const params = new URLSearchParams({
    latitude: String(targetLat),
    longitude: String(targetLng),
    current: 'temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,visibility',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'Asia/Kolkata',
    forecast_days: '5',
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Open-Meteo weather API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    hourly?: {
      time?: string[];
      temperature_2m?: number[];
      precipitation_probability?: number[];
      wind_speed_10m?: number[];
      visibility?: number[];
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
      wind_speed_10m_max?: number[];
    };
  };

  const curr = data.current ?? {};
  const hourlyTimes = data.hourly?.time ?? [];
  const nowIsoHour = new Date().toISOString().slice(0, 13);
  let startIdx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= nowIsoHour);
  if (startIdx < 0) startIdx = 0;

  const hourly = hourlyTimes.slice(startIdx, startIdx + 24).map((t, i) => {
    const idx = startIdx + i;
    return {
      time: t,
      tempC: data.hourly?.temperature_2m?.[idx] ?? 0,
      rainProbPct: data.hourly?.precipitation_probability?.[idx] ?? 0,
      windKmh: data.hourly?.wind_speed_10m?.[idx] ?? 0,
    };
  });

  const currentVisM = data.hourly?.visibility?.[startIdx];
  const currentRainProb = hourly[0]?.rainProbPct ?? 0;
  const code = curr.weather_code ?? 0;
  const precip = curr.precipitation ?? 0;
  const wind = curr.wind_speed_10m ?? 0;

  const daily = (data.daily?.time ?? []).map((date, idx) => ({
    date,
    tempMaxC: data.daily?.temperature_2m_max?.[idx] ?? 0,
    tempMinC: data.daily?.temperature_2m_min?.[idx] ?? 0,
    rainProbMaxPct: data.daily?.precipitation_probability_max?.[idx] ?? 0,
    windMaxKmh: data.daily?.wind_speed_10m_max?.[idx] ?? 0,
    weatherCode: data.daily?.weather_code?.[idx] ?? 0,
  }));

  return {
    lat: targetLat,
    lng: targetLng,
    locationLabel: label,
    isPreviewFallback,
    fetchedAt: new Date().toISOString(),
    temperatureC: curr.temperature_2m ?? 0,
    apparentTempC: curr.apparent_temperature ?? curr.temperature_2m ?? 0,
    rainProbabilityPct: currentRainProb,
    precipitationMm: precip,
    windSpeedKmh: wind,
    visibilityKm: typeof currentVisM === 'number' ? Number((currentVisM / 1000).toFixed(1)) : null,
    weatherCode: code,
    conditionText: describeWeatherCode(code),
    advisory: buildRidingAdvisory(currentRainProb, precip, wind, code),
    hourly,
    daily,
  };
}
