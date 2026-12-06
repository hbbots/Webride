import { CameraDatasetMeta, KeralaCamera, KeralaCameraCategory } from '../types/rider';

export const KERALA_CAMERA_RAW_URL =
  'https://raw.githubusercontent.com/rameshvoltella/KeralaAICameraTracker/refs/heads/main/app/src/main/assets/ailocations.json';
export const KERALA_CAMERA_REPO_URL = 'https://github.com/rameshvoltella/KeralaAICameraTracker';

const IDB_NAME = 'riderx_offline_db';
const IDB_STORE = 'datasets';
const IDB_KEY_CAMERAS = 'kerala_cameras_v1';
const META_LS_KEY = 'riderx_camera_meta_v1';

interface RawCameraRecord {
  Unique_id?: string | number;
  District?: string;
  Location?: string;
  Lat?: string | number;
  Long?: string | number;
  Type?: string;
}

function classifyCameraType(rawType: string): KeralaCameraCategory {
  const norm = rawType.trim().toUpperCase();
  if (norm.includes('PVDS') || norm.includes('PARKING')) return 'PVDS';
  if (norm.includes('SVDS') || norm.includes('SPEED')) return 'SVDS';
  if (norm.includes('AI') || norm.includes('RLVD') || norm.includes('CAMERA')) return 'AI Camera';
  return 'Other';
}

function normalizeDistrict(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Unknown';
  const upper = trimmed.toUpperCase();
  if (upper === 'TVM' || upper.includes('TRIVANDRUM') || upper.includes('THIRUVANANTHAPURAM')) {
    return 'Thiruvananthapuram';
  }
  if (upper.includes('KOLLAM')) return 'Kollam';
  if (upper.includes('PATHANAMTHITTA')) return 'Pathanamthitta';
  if (upper.includes('ALAPPUZHA') || upper.includes('ALLEPPEY')) return 'Alappuzha';
  if (upper.includes('KOTTAYAM')) return 'Kottayam';
  if (upper.includes('IDUKKI')) return 'Idukki';
  if (upper.includes('ERNAKULAM') || upper.includes('KOCHI')) return 'Ernakulam';
  if (upper.includes('THRISSUR') || upper.includes('TRICHUR')) return 'Thrissur';
  if (upper.includes('PALAKKAD') || upper.includes('PALGHAT')) return 'Palakkad';
  if (upper.includes('MALAPPURAM')) return 'Malappuram';
  if (upper.includes('KOZHIKODE') || upper.includes('CALICUT')) return 'Kozhikode';
  if (upper.includes('WAYANAD')) return 'Wayanad';
  if (upper.includes('KANNUR') || upper.includes('CANNANORE')) return 'Kannur';
  if (upper.includes('KASARAGOD') || upper.includes('KASARGOD')) return 'Kasaragod';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

export function parseAndValidateCameras(rawList: unknown): {
  cameras: KeralaCamera[];
  meta: Omit<CameraDatasetMeta, 'lastSyncedAt' | 'fromCache'>;
} {
  const list = Array.isArray(rawList) ? (rawList as RawCameraRecord[]) : [];
  const cameras: KeralaCamera[] = [];
  const seenUniqueIds = new Map<string, number>();
  let duplicateIdsHandled = 0;
  let invalidCount = 0;

  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (!row || typeof row !== 'object') {
      invalidCount++;
      continue;
    }

    const lat = Number(row.Lat);
    const lng = Number(row.Long);

    // Kerala bounding box check (generous margin covering all 14 districts)
    const validLat = Number.isFinite(lat) && lat >= 7.8 && lat <= 13.2;
    const validLng = Number.isFinite(lng) && lng >= 74.2 && lng <= 78.2;
    if (!validLat || !validLng) {
      invalidCount++;
      continue;
    }

    const baseUid =
      row.Unique_id !== undefined && row.Unique_id !== null && String(row.Unique_id).trim() !== ''
        ? String(row.Unique_id).trim()
        : `AUTO-${i + 1}`;

    const seenCount = seenUniqueIds.get(baseUid) ?? 0;
    seenUniqueIds.set(baseUid, seenCount + 1);
    let safeId = baseUid;
    if (seenCount > 0) {
      duplicateIdsHandled++;
      safeId = `${baseUid}#${seenCount + 1}`;
    }

    const rawType = typeof row.Type === 'string' && row.Type.trim() ? row.Type.trim() : 'AI Camera';
    const district = normalizeDistrict(typeof row.District === 'string' ? row.District : '');
    const location =
      typeof row.Location === 'string' && row.Location.trim()
        ? row.Location.trim()
        : `${district} Junction #${i + 1}`;

    cameras.push({
      id: safeId,
      uniqueId: baseUid,
      district,
      location,
      lat,
      lng,
      rawType,
      category: classifyCameraType(rawType),
    });
  }

  return {
    cameras,
    meta: {
      sourceUrl: KERALA_CAMERA_RAW_URL,
      repoUrl: KERALA_CAMERA_REPO_URL,
      totalRawCount: list.length,
      validCount: cameras.length,
      duplicateIdsHandled,
      invalidCount,
      verificationStatus:
        'Third-party community dataset (unverified crowd/public compilation, not an official live MVD feed)',
    },
  };
}

function openDatasetDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

async function saveCamerasToIDB(cameras: KeralaCamera[]): Promise<void> {
  try {
    const db = await openDatasetDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(cameras, IDB_KEY_CAMERAS);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback gracefully if IndexedDB is blocked
  }
}

export async function loadCachedCameras(): Promise<{
  cameras: KeralaCamera[];
  meta: CameraDatasetMeta | null;
}> {
  let meta: CameraDatasetMeta | null = null;
  try {
    const rawMeta = localStorage.getItem(META_LS_KEY);
    if (rawMeta) {
      meta = { ...(JSON.parse(rawMeta) as CameraDatasetMeta), fromCache: true };
    }
  } catch {
    meta = null;
  }

  try {
    const db = await openDatasetDB();
    const cameras = await new Promise<KeralaCamera[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY_CAMERAS);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as KeralaCamera[]) : []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return { cameras, meta };
  } catch {
    return { cameras: [], meta };
  }
}

export async function clearCachedCameras(): Promise<void> {
  localStorage.removeItem(META_LS_KEY);
  try {
    const db = await openDatasetDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY_CAMERAS);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function fetchAndSyncKeralaCameras(): Promise<{
  cameras: KeralaCamera[];
  meta: CameraDatasetMeta;
}> {
  let rawRecords: unknown = null;

  try {
    const directRes = await fetch(KERALA_CAMERA_RAW_URL, { cache: 'no-store' });
    if (directRes.ok) {
      rawRecords = await directRes.json();
    }
  } catch {
    // Fallback to backend proxy if direct fetch fails
  }

  if (!rawRecords) {
    const proxyRes = await fetch('/api/kerala-cameras');
    if (!proxyRes.ok) {
      throw new Error(`Failed to fetch Kerala AI camera dataset (HTTP ${proxyRes.status})`);
    }
    const payload = (await proxyRes.json()) as { records?: unknown };
    rawRecords = payload.records;
  }

  const parsed = parseAndValidateCameras(rawRecords);
  const fullMeta: CameraDatasetMeta = {
    ...parsed.meta,
    lastSyncedAt: new Date().toISOString(),
    fromCache: false,
  };

  await saveCamerasToIDB(parsed.cameras);
  try {
    localStorage.setItem(META_LS_KEY, JSON.stringify(fullMeta));
  } catch {
    // Ignore localStorage quota errors
  }

  return { cameras: parsed.cameras, meta: fullMeta };
}
