/**
 * Kullanıcı ayarları ve grafik profilleri.
 */

const SETTINGS_STORAGE_KEY = 'ironborn_settings_v1';

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Düşük',
    pixelRatioCap: 1.0,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    rainCount: 450,
    foliageDensity: 0.7
  },
  medium: {
    label: 'Orta',
    pixelRatioCap: 1.5,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    rainCount: 1100,
    foliageDensity: 1.0
  },
  high: {
    label: 'Yüksek',
    pixelRatioCap: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    rainCount: 1800,
    foliageDensity: 1.0
  }
};

export const DEFAULT_SETTINGS = {
  graphicsQuality: 'medium',
  shadows: true,
  rainEnabled: true,
  dayNightSpeed: 1.0, // 0 = sabit, 1 = normal akış
  mouseSensitivity: 1.0,
  invertY: false,
  masterVolume: 0.45
};

export function loadSettings() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Depolama dolu veya kısıtlı ise sessizce devam et
  }
}
