import express from "express";
import cors from "cors";
import { LRUCache } from "./cache/lruCache";
import { AsyncQueue } from "./queue";
import { RateLimiter } from "./rateLimiter";
import { MetricsTracker } from "./metrics";
import { createUser, getUser, upsertUser } from "./mockData";
import { User } from "./types";

const PORT = Number(process.env.PORT ?? 3000);
const CACHE_TTL_MS = 60_000;
const CACHE_CAPACITY = 100;

const app = express();
const cache = new LRUCache<number, User>(CACHE_CAPACITY, CACHE_TTL_MS);
const fetchQueue = new AsyncQueue(3);
const rateLimiter = new RateLimiter();
const metrics = new MetricsTracker();
const inflightFetches = new Map<number, Promise<User | null>>();

app.use(cors());
app.use(express.json());

app.use(metrics.middleware());

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`
    );
  });
  next();
});

app.use((req, res, next) => {
  const key = req.ip ?? "unknown";
  const result = rateLimiter.attempt(key);
  if (!result.allowed) {
    res
      .status(429)
      .json({ message: "Rate limit exceeded. Please try again later.", retryAfterMs: result.retryAfterMs });
    return;
  }
  next();
});

const fetchUserViaQueue = (userId: number): Promise<User | null> => {
  return fetchQueue.enqueue(
    () =>
      new Promise<User | null>((resolve) => {
        setTimeout(() => {
          resolve(getUser(userId));
        }, 200);
      })
  );
};

app.get("/users/:id", async (req, res) => {
  const userId = Number(req.params.id);
  if (Number.isNaN(userId) || userId <= 0) {
    res.status(400).json({ message: "User ID must be a positive number." });
    return;
  }

  const cachedUser = cache.get(userId);
  if (cachedUser) {
    metrics.recordCacheHit();
    res.json({ data: cachedUser, source: "cache" });
    return;
  }
  metrics.recordCacheMiss();

  let inflight = inflightFetches.get(userId);
  if (!inflight) {
    inflight = fetchUserViaQueue(userId);
    inflightFetches.set(userId, inflight);
    inflight.finally(() => inflightFetches.delete(userId));
  }

  try {
    const user = await inflight;
    if (!user) {
      res.status(404).json({ message: `User with id ${userId} was not found.` });
      return;
    }
    if (!cache.has(userId)) {
      cache.set(userId, user);
    }
    res.json({ data: user, source: "database" });
  } catch (error) {
    console.error("Failed to fetch user", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

app.post("/users", (req, res) => {
  const { id, name, email } = req.body ?? {};
  if (!name || !email) {
    res.status(400).json({ message: "Both name and email are required." });
    return;
  }
  const userId = id ? Number(id) : undefined;
  if (userId !== undefined && (Number.isNaN(userId) || userId <= 0)) {
    res.status(400).json({ message: "Provided ID must be a positive number." });
    return;
  }
  const newUser = createUser({ id: userId, name, email });
  cache.set(newUser.id, newUser);
  res.status(201).json({ data: newUser });
});

app.delete("/cache", (_req, res) => {
  cache.clear();
  res.json({ message: "Cache cleared." });
});

app.get("/cache-status", (_req, res) => {
  const cacheStats = cache.stats();
  const metricsSnapshot = metrics.snapshot();
  res.json({
    cache: {
      size: cacheStats.size,
      hits: cacheStats.hits,
      misses: cacheStats.misses,
      ttlSeconds: CACHE_TTL_MS / 1000,
    },
    metrics: metricsSnapshot,
  });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`🚀 User data API is running on http://localhost:${PORT}`);
});



