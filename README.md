# User Data API (Express + TypeScript)

This project exposes a production-ready Express.js API that serves mock user data with:

- 60s LRU in-memory caching plus background cleanup and stats
- Burst-aware rate limiting (10 req/min and max 5 requests per rolling 10s window)
- Async queue that simulates database work while deduplicating concurrent fetches
- Monitoring hooks exposing cache/latency metrics

## Getting Started

```bash
npm install
npm run dev          # start with ts-node-dev (auto reload)
npm run build        # type-check and emit JS into dist/
npm start            # run the compiled server
```

The server defaults to `http://localhost:3000`. Override with `PORT=<value> npm run dev`.

## Available Endpoints

| Method | Path            | Description |
| ------ | --------------- | ----------- |
| GET    | `/users/:id`    | Fetch user by ID. First request triggers queued DB simulation (200 ms), subsequent requests are served from cache until TTL expires. |
| POST   | `/users`        | Create or upsert a user (`name`, `email`, optional `id`). New record is cached immediately. |
| DELETE | `/cache`        | Manually clear cache and reset hit/miss counters. |
| GET    | `/cache-status` | Returns cache size, hit/miss counts, TTL, plus aggregate latency/error metrics. |

## Testing the Requirements

1. **Caching effect** – call `GET /users/1` twice. Expect ~200 ms on the first call, then <10 ms with `source: "cache"`.
2. **Rate limiting** – fire more than 5 requests within 10 s from the same IP or 10 within a minute. The API responds with HTTP `429` and a retry hint.
3. **Async processing** – fire multiple `GET /users/1` in parallel. Only the first request hits the "database"; the others wait on the same queued job and reuse the cached result.
4. **Manual cache management** – `DELETE /cache` resets the cache; `GET /cache-status` reflects hit/miss counters and rolling average response times.

You can use Postman, Bruno, curl, or k6 to validate latency differences and rate limiting behavior under load.

## Monitoring

A lightweight metrics tracker records total requests, error counts, cache hits/misses, and moving average response time. These values are surfaced via `/cache-status` and logged per request, making it easy to plug into external monitoring (e.g., Promtail → Loki, or ship logs to your preferred APM). Extend the tracker to export Prometheus metrics if needed.



