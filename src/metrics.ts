import { RequestHandler } from "express";
import { MetricsSnapshot } from "./types";

export class MetricsTracker {
  private totalRequests = 0;
  private totalErrors = 0;
  private totalResponseTimeMs = 0;
  private cacheHits = 0;
  private cacheMisses = 0;

  middleware(): RequestHandler {
    return (_req, res, next) => {
      const start = Date.now();
      this.totalRequests++;
      res.on("finish", () => {
        this.totalResponseTimeMs += Date.now() - start;
        if (res.statusCode >= 400) {
          this.totalErrors++;
        }
      });
      next();
    };
  }

  recordCacheHit(): void {
    this.cacheHits++;
  }

  recordCacheMiss(): void {
    this.cacheMisses++;
  }

  snapshot(): MetricsSnapshot {
    return {
      totalRequests: this.totalRequests,
      totalErrors: this.totalErrors,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      averageResponseTimeMs:
        this.totalRequests === 0
          ? 0
          : parseFloat(
              (this.totalResponseTimeMs / this.totalRequests).toFixed(2)
            ),
    };
  }
}



