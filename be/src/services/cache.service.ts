import fs from 'fs';
import path from 'path';
import os from 'os';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class AppCacheService {
  private memoryCache = new Map<string, CacheEntry<any>>();
  private aiDiskCachePath: string;
  private aiPersistentMap: Record<string, any> = {};

  constructor() {
    const cacheDir = path.join(os.tmpdir(), 'sitara-cache');
    try {
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }
    } catch {
      // Fallback if tmpdir creation fails
    }
    this.aiDiskCachePath = path.join(cacheDir, 'ai-triage-cache.json');
    this.loadPersistentAICache();
  }

  private loadPersistentAICache(): void {
    try {
      if (fs.existsSync(this.aiDiskCachePath)) {
        const raw = fs.readFileSync(this.aiDiskCachePath, 'utf-8');
        this.aiPersistentMap = JSON.parse(raw) || {};
      }
    } catch {
      this.aiPersistentMap = {};
    }
  }

  private savePersistentAICache(): void {
    try {
      fs.writeFileSync(this.aiDiskCachePath, JSON.stringify(this.aiPersistentMap), 'utf-8');
    } catch {
      // Non-fatal if filesystem is read-only
    }
  }

  get<T>(key: string): T | null {
    const entry = this.memoryCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memoryCache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number = 15 * 60 * 1000): void {
    this.memoryCache.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  del(key: string): void {
    this.memoryCache.delete(key);
  }

  delByPrefix(prefix: string): void {
    for (const key of this.memoryCache.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryCache.delete(key);
      }
    }
  }

  getAICache<T>(hashKey: string): T | null {
    const mem = this.get<T>(`ai:${hashKey}`);
    if (mem) return mem;

    if (this.aiPersistentMap[hashKey]) {
      const val = this.aiPersistentMap[hashKey] as T;
      this.set(`ai:${hashKey}`, val, 30 * 24 * 60 * 60 * 1000);
      return val;
    }
    return null;
  }

  setAICache<T>(hashKey: string, value: T): void {
    this.set(`ai:${hashKey}`, value, 30 * 24 * 60 * 60 * 1000);
    this.aiPersistentMap[hashKey] = value;
    this.savePersistentAICache();
  }

  stats() {
    return {
      memoryKeys: this.memoryCache.size,
      persistentAIKeys: Object.keys(this.aiPersistentMap).length,
    };
  }
}

export const appCache = new AppCacheService();

