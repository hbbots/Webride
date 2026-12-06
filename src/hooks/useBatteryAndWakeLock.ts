import { useEffect, useState } from 'react';

export interface BatteryState {
  supported: boolean;
  levelPct: number | null;
  charging: boolean | null;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function useBatteryStatus(): BatteryState {
  const [battery, setBattery] = useState<BatteryState>({
    supported: false,
    levelPct: null,
    charging: null,
  });

  useEffect(() => {
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') return;

    let manager: BatteryManagerLike | null = null;
    const sync = () => {
      if (!manager) return;
      setBattery({
        supported: true,
        levelPct: Math.round(manager.level * 100),
        charging: manager.charging,
      });
    };

    nav
      .getBattery()
      .then((bm) => {
        manager = bm;
        sync();
        bm.addEventListener('levelchange', sync);
        bm.addEventListener('chargingchange', sync);
      })
      .catch(() => {
        setBattery({ supported: false, levelPct: null, charging: null });
      });

    return () => {
      if (manager) {
        manager.removeEventListener('levelchange', sync);
        manager.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return battery;
}

export function useWakeLock(enabled: boolean): { active: boolean; supported: boolean } {
  const [active, setActive] = useState(false);
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  useEffect(() => {
    if (!supported || !enabled) {
      setActive(false);
      return;
    }

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        const s = await nav.wakeLock.request('screen');
        if (cancelled) {
          await s.release();
          return;
        }
        sentinel = s;
        setActive(true);
      } catch {
        setActive(false);
      }
    };

    acquire();

    const handleVis = () => {
      if (document.visibilityState === 'visible' && enabled) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', handleVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVis);
      if (sentinel) {
        sentinel.release().catch(() => {});
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { active, supported };
}
