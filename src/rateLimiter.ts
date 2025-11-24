import { RateLimitResult } from "./types";

type WindowConfig = {
  windowMs: number;
  limit: number;
};

type Tracker = {
  minute: number[];
  burst: number[];
};

const MINUTE_WINDOW: WindowConfig = { windowMs: 60_000, limit: 10 };
const BURST_WINDOW: WindowConfig = { windowMs: 10_000, limit: 5 };

export class RateLimiter {
  private readonly requests = new Map<string, Tracker>();
  private cleanupTimer: NodeJS.Timeout;

  constructor(
    private readonly minuteWindow: WindowConfig = MINUTE_WINDOW,
    private readonly burstWindow: WindowConfig = BURST_WINDOW
  ) {
    this.cleanupTimer = setInterval(() => this.cleanup(), this.minuteWindow.windowMs);
    this.cleanupTimer.unref?.();
  }

  attempt(key: string): RateLimitResult {
    const now = Date.now();
    const tracker = this.requests.get(key) ?? { minute: [], burst: [] };
    tracker.minute = tracker.minute.filter((ts) => now - ts < this.minuteWindow.windowMs);
    tracker.burst = tracker.burst.filter((ts) => now - ts < this.burstWindow.windowMs);

    const minuteExceeded = tracker.minute.length >= this.minuteWindow.limit;
    const burstExceeded = tracker.burst.length >= this.burstWindow.limit;

    if (minuteExceeded || burstExceeded) {
      const retryAfterMs = Math.max(
        minuteExceeded
          ? this.minuteWindow.windowMs - (now - tracker.minute[0])
          : Number.MIN_SAFE_INTEGER,
        burstExceeded
          ? this.burstWindow.windowMs - (now - tracker.burst[0])
          : Number.MIN_SAFE_INTEGER
      );
      this.requests.set(key, tracker);
      return { allowed: false, retryAfterMs: Math.max(retryAfterMs, 0) };
    }

    tracker.minute.push(now);
    tracker.burst.push(now);
    this.requests.set(key, tracker);
    return { allowed: true };
  }

  dispose(): void {
    clearInterval(this.cleanupTimer);
    this.requests.clear();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, tracker] of this.requests.entries()) {
      const hasRecent =
        tracker.minute.some((ts) => now - ts < this.minuteWindow.windowMs) ||
        tracker.burst.some((ts) => now - ts < this.burstWindow.windowMs);
      if (!hasRecent) {
        this.requests.delete(key);
      }
    }
  }
}



