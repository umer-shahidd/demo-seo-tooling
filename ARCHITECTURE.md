## Implementation Notes

### Caching
- `LRUCache` stores up to 100 users and evicts by recency once the 60 s TTL expires or capacity is exceeded.
- Cache hits/misses/size are tracked internally and surfaced in `/cache-status`.
- A background cleaner runs every 5 s to purge stale entries, keeping memory flat during high churn.
- Deduplicated inflight fetches ensure only the first miss performs work, preventing cache stampede scenarios.

### Rate Limiting
- `RateLimiter` combines two rolling windows per IP address: 10 requests/60 s and 5 requests/10 s.
- Each request clears expired timestamps before counting, approximating a token-bucket with burst capacity.
- Exceeding either window returns HTTP 429 plus `retryAfterMs` so clients can back off intelligently.

### Asynchronous Processing
- `AsyncQueue` coordinates all faux database calls with a concurrency of 3 workers.
- `GET /users/:id` enqueues a job that resolves after 200 ms, simulating IO latency.
- Concurrent requests for the same ID attach to the same inflight Promise, so the queue executes once, updates the cache, and shares the result.
- Application-level metrics (requests, errors, avg latency, cache stats) are captured via middleware and exposed for monitoring/alerting.



