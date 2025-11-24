export interface User {
  id: number;
  name: string;
  email: string;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
}

export interface CacheStatus extends CacheStats {
  ttlSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs?: number;
}

export interface MetricsSnapshot {
  totalRequests: number;
  totalErrors: number;
  cacheHits: number;
  cacheMisses: number;
  averageResponseTimeMs: number;
}



