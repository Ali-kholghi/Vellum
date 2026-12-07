import { BUILTIN_WALLPAPERS } from './presets';
import {
  DEFAULT_ANDROID_CONFIG,
  DEFAULT_SECURITY_POLICY,
  type AndroidBuildConfig,
  type SecurityPolicy,
  type WallpaperItem,
} from './types';

const STORAGE_KEYS = {
  wallpapers: 'vellum.wallpapers.v1',
  activeId: 'vellum.activeId.v1',
  policy: 'vellum.policy.v1',
  androidConfig: 'vellum.androidConfig.v1',
} as const;

const RETIRED_BUILTIN_IDS = new Set(['solar-chrono', 'solar-horizon']);

export function loadPersistedWallpapers(): WallpaperItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.wallpapers);
    if (!raw) return BUILTIN_WALLPAPERS;
    const parsed = JSON.parse(raw) as WallpaperItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return BUILTIN_WALLPAPERS;
    const builtinMap = new Map(BUILTIN_WALLPAPERS.map((b) => [b.id, b]));
    // Prune retired built-ins and refresh built-ins whose code was upgraded
    const cleaned = parsed
      .filter((w) => !(w.source === 'builtin' && RETIRED_BUILTIN_IDS.has(w.id)))
      .map((w) => {
        if (w.source === 'builtin') {
          const latest = builtinMap.get(w.id);
          if (latest && latest.updatedAt > w.updatedAt) {
            return latest;
          }
        }
        return w;
      });
    // Keep any user-uploaded / edited items and ensure all current built-ins exist
    const existingIds = new Set(cleaned.map((w) => w.id));
    const missingBuiltins = BUILTIN_WALLPAPERS.filter((b) => !existingIds.has(b.id));
    return [...cleaned, ...missingBuiltins];
  } catch {
    return BUILTIN_WALLPAPERS;
  }
}

export function savePersistedWallpapers(items: WallpaperItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.wallpapers, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function loadActiveWallpaperId(wallpapers: WallpaperItem[]): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.activeId);
    if (stored && wallpapers.some((w) => w.id === stored)) {
      return stored;
    }
  } catch {
    // fallback
  }
  return wallpapers[0]?.id ?? BUILTIN_WALLPAPERS[0].id;
}

export function saveActiveWallpaperId(id: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.activeId, id);
  } catch {
    // ignore
  }
}

export function loadSecurityPolicy(): SecurityPolicy {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.policy);
    if (!raw) return DEFAULT_SECURITY_POLICY;
    return { ...DEFAULT_SECURITY_POLICY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SECURITY_POLICY;
  }
}

export function saveSecurityPolicy(policy: SecurityPolicy): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.policy, JSON.stringify(policy));
  } catch {
    // ignore
  }
}

export function loadAndroidConfig(): AndroidBuildConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.androidConfig);
    if (!raw) return DEFAULT_ANDROID_CONFIG;
    return { ...DEFAULT_ANDROID_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_ANDROID_CONFIG;
  }
}

export function saveAndroidConfig(config: AndroidBuildConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.androidConfig, JSON.stringify(config));
  } catch {
    // ignore
  }
}
