import { CacheStats, CacheStatus } from "../types";

type CacheEntry<V> = {
  value: V;
  expiresAt: number;
};

export class LRUCache<K, V> {
  private cache = new Map<K, CacheEntry<V>>();
  private hits = 0;
  private misses = 0;
  private cleanupTimer: NodeJS.Timeout;

  constructor(
    private readonly capacity: number,
    private readonly ttlMs: number,
    cleanupIntervalMs = 5000
  ) {
    this.cleanupTimer = setInterval(() => this.evictExpired(), cleanupIntervalMs);
    this.cleanupTimer.unref?.();
  }

  get(key: K): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return undefined;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
    if (this.cache.size > this.capacity) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
  }

  has(key: K): boolean {
    const entry = this.cache.get(key);
    if (!entry) {
      return false;
    }
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
    };
  }

  status(ttlSeconds: number): CacheStatus {
    return {
      ...this.stats(),
      ttlSeconds,
    };
  }

  dispose(): void {
    clearInterval(this.cleanupTimer);
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
  }
}

