import { ThemeConfig, ThemePreset } from '../types/rider';

export const BUILTIN_THEMES: ThemePreset[] = [
  {
    id: 'neon-blue',
    name: 'Neon Blue',
    isLight: false,
    bg: '#050810',
    surface: '#0b1222',
    surface2: '#121d36',
    border: 'rgba(56, 189, 248, 0.22)',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#00e5ff',
    accent2: '#2563eb',
    glow: 'rgba(0, 229, 255, 0.28)',
  },
  {
    id: 'cyber-purple',
    name: 'Cyber Purple',
    isLight: false,
    bg: '#070512',
    surface: '#110d24',
    surface2: '#1a1438',
    border: 'rgba(168, 85, 247, 0.24)',
    text: '#f5f3ff',
    muted: '#a78bfa',
    accent: '#c084fc',
    accent2: '#7c3aed',
    glow: 'rgba(192, 132, 252, 0.3)',
  },
  {
    id: 'racing-red',
    name: 'Racing Red',
    isLight: false,
    bg: '#0c0507',
    surface: '#170a0e',
    surface2: '#241016',
    border: 'rgba(239, 68, 68, 0.25)',
    text: '#fef2f2',
    muted: '#fca5a5',
    accent: '#ff2e4c',
    accent2: '#dc2626',
    glow: 'rgba(255, 46, 76, 0.32)',
  },
  {
    id: 'emerald-green',
    name: 'Emerald Green',
    isLight: false,
    bg: '#040d0a',
    surface: '#091914',
    surface2: '#0f2820',
    border: 'rgba(16, 185, 129, 0.24)',
    text: '#ecfdf5',
    muted: '#6ee7b7',
    accent: '#10b981',
    accent2: '#059669',
    glow: 'rgba(16, 185, 129, 0.28)',
  },
  {
    id: 'luxury-silver',
    name: 'Luxury Silver',
    isLight: false,
    bg: '#090a0d',
    surface: '#14171c',
    surface2: '#1e232b',
    border: 'rgba(203, 213, 225, 0.2)',
    text: '#f8fafc',
    muted: '#cbd5e1',
    accent: '#e2e8f0',
    accent2: '#94a3b8',
    glow: 'rgba(226, 232, 240, 0.2)',
  },
  {
    id: 'amber-sport',
    name: 'Amber Sport',
    isLight: false,
    bg: '#0c0804',
    surface: '#181108',
    surface2: '#261a0c',
    border: 'rgba(245, 158, 11, 0.25)',
    text: '#fffbeb',
    muted: '#fcd34d',
    accent: '#f59e0b',
    accent2: '#ea580c',
    glow: 'rgba(245, 158, 11, 0.3)',
  },
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    isLight: false,
    bg: '#000000',
    surface: '#0a0a0c',
    surface2: '#141418',
    border: 'rgba(148, 163, 184, 0.16)',
    text: '#ffffff',
    muted: '#9ca3af',
    accent: '#38bdf8',
    accent2: '#0ea5e9',
    glow: 'rgba(56, 189, 248, 0.2)',
  },
  {
    id: 'arctic-white',
    name: 'Arctic White',
    isLight: true,
    bg: '#f1f5f9',
    surface: '#ffffff',
    surface2: '#e2e8f0',
    border: 'rgba(15, 23, 42, 0.14)',
    text: '#0f172a',
    muted: '#475569',
    accent: '#0284c7',
    accent2: '#1d4ed8',
    glow: 'rgba(2, 132, 199, 0.16)',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    isLight: false,
    bg: '#090414',
    surface: '#120826',
    surface2: '#1c0d3a',
    border: 'rgba(244, 63, 94, 0.28)',
    text: '#fdf2f8',
    muted: '#f9a8d4',
    accent: '#facc15',
    accent2: '#ec4899',
    glow: 'rgba(250, 204, 21, 0.28)',
  },
  {
    id: 'minimal-digital',
    name: 'Minimal Digital',
    isLight: false,
    bg: '#0b0f14',
    surface: '#131922',
    surface2: '#1b2431',
    border: 'rgba(148, 163, 184, 0.14)',
    text: '#e2e8f0',
    muted: '#94a3b8',
    accent: '#60a5fa',
    accent2: '#3b82f6',
    glow: 'rgba(96, 165, 250, 0.15)',
  },
  {
    id: 'demon-inferno',
    name: 'Demon Inferno',
    isLight: false,
    bg: '#060203',
    surface: '#130508',
    surface2: '#22080d',
    border: 'rgba(255, 23, 54, 0.34)',
    text: '#fff1f2',
    muted: '#fda4af',
    accent: '#ff1736',
    accent2: '#ff6b00',
    glow: 'rgba(255, 23, 54, 0.42)',
  },
  {
    id: 'blood-moon',
    name: 'Blood Moon',
    isLight: false,
    bg: '#070209',
    surface: '#140517',
    surface2: '#230826',
    border: 'rgba(225, 29, 72, 0.32)',
    text: '#fdf2f8',
    muted: '#f472b6',
    accent: '#e11d48',
    accent2: '#9333ea',
    glow: 'rgba(225, 29, 72, 0.38)',
  },
  {
    id: 'hellfire-forge',
    name: 'Hellfire Forge',
    isLight: false,
    bg: '#080402',
    surface: '#160b04',
    surface2: '#261206',
    border: 'rgba(255, 77, 0, 0.34)',
    text: '#fff7ed',
    muted: '#fdba74',
    accent: '#ff4d00',
    accent2: '#ffb703',
    glow: 'rgba(255, 77, 0, 0.4)',
  },
  {
    id: 'abyssal-venom',
    name: 'Abyssal Venom',
    isLight: false,
    bg: '#030704',
    surface: '#08140b',
    surface2: '#0f2414',
    border: 'rgba(57, 255, 20, 0.28)',
    text: '#f0fdf4',
    muted: '#86efac',
    accent: '#39ff14',
    accent2: '#16a34a',
    glow: 'rgba(57, 255, 20, 0.34)',
  },
  {
    id: 'shadow-demon',
    name: 'Shadow Demon',
    isLight: false,
    bg: '#030306',
    surface: '#0b0b13',
    surface2: '#151424',
    border: 'rgba(244, 63, 94, 0.28)',
    text: '#f8fafc',
    muted: '#a5b4fc',
    accent: '#fb7185',
    accent2: '#6366f1',
    glow: 'rgba(244, 63, 94, 0.34)',
  },
];

export function resolveEffectiveTheme(config: ThemeConfig): ThemePreset {
  const base =
    config.activeThemeId === 'custom'
      ? config.customTheme
      : BUILTIN_THEMES.find((t) => t.id === config.activeThemeId) ?? BUILTIN_THEMES[0];

  if (config.mode === 'day') {
    if (base.isLight) return base;
    return {
      ...BUILTIN_THEMES.find((t) => t.id === 'arctic-white')!,
      accent: base.accent === '#e2e8f0' ? '#0284c7' : base.accent,
    };
  }

  if (config.mode === 'auto') {
    const hour = new Date().getHours();
    const isDaytime = hour >= 6 && hour < 18;
    if (isDaytime && !base.isLight) {
      return {
        ...BUILTIN_THEMES.find((t) => t.id === 'arctic-white')!,
        accent: base.accent === '#e2e8f0' ? '#0284c7' : base.accent,
      };
    }
  }

  return base;
}

export function applyThemeToDocument(config: ThemeConfig): ThemePreset {
  const theme = resolveEffectiveTheme(config);
  const root = document.documentElement;

  if (theme.isLight) {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }

  root.style.setProperty('--rx-bg', theme.bg);
  root.style.setProperty('--rx-surface', theme.surface);
  root.style.setProperty('--rx-surface-2', theme.surface2);
  root.style.setProperty('--rx-border', theme.border);
  root.style.setProperty('--rx-text', theme.text);
  root.style.setProperty('--rx-muted', theme.muted);
  root.style.setProperty('--rx-accent', theme.accent);
  root.style.setProperty('--rx-accent-2', theme.accent2);
  root.style.setProperty('--rx-glow', theme.glow);
  root.style.setProperty('--rx-neon-intensity', String(config.neonIntensity));
  root.style.setProperty('--rx-anim-speed', String(config.animationIntensity));

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.bg);
  }

  return theme;
}
