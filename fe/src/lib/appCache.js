/**
 * SITARA Client-Side Cache-First Utility
 * Prevents redundant API / LLM / system hits across page mounts and navigations.
 */

const CACHE_PREFIX = 'sitara_cache_v1:';
export const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function getCachedData(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
      return { data: parsed.data, expired: true };
    }
    return { data: parsed.data, expired: false };
  } catch {
    return null;
  }
}

export function setCachedData(key, data, ttlMs = DEFAULT_TTL_MS) {
  try {
    localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({
        data,
        cachedAt: Date.now(),
        expiresAt: Date.now() + ttlMs,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function invalidateCachedData(keyPrefix = '') {
  try {
    const fullPrefix = CACHE_PREFIX + keyPrefix;
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(fullPrefix)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Resolves API base URL automatically:
 * - Ignores any deprecated/dead onrender.com URL even if still present in hosting env vars
 * - Uses http://localhost:5000 in local development
 * - Uses Netlify Function endpoint in production
 */
export function getApiBaseUrl() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && !envUrl.includes('onrender.com')) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:5000';
    }
    if (host.endsWith('.netlify.app')) {
      return '';
    }
  }
  return 'https://sitara-app.netlify.app';
}

/**
 * Fetch wrapper with fast timeout so a sleeping backend never blocks the UI.
 */
export async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

