# Pizza Shop Lab

Interactive one-page lessons that teach system design by growing one pizza shop.
Open `index.html` (the hub) to start.

Each page is self-contained: inline CSS and JavaScript, no dependencies, no
build step, no backend. Once merged to `main`, GitHub Pages serves this folder at
`/break-my-system/pizza-empire/`.

| # | Page | Teaches |
|---|---|---|
| — | `index.html` | Hub: the five acts and all 18 planned lessons |
| 1 | `bottlenecks.html` | Bottlenecks and capacity |
| 2 | `queues.html` | Queues and why 90% busy feels terrible |
| 3 | `database.html` | From paper tickets to a database: saving, scans, indexes |
| 4 | `saying-no.html` | Backpressure, load shedding, rate limits |
| 5 | `oven-breaks.html` | Single points of failure, N+1, blast radius |
| 6 | `call-back.html` | Retries, backoff, jitter, thundering herd |
| 7 | `charged-twice.html` | Idempotency |
| 8 | `which-shop.html` | Load balancing, health checks |
| 9 | `one-menu.html` | Replication, consistency, network splits |
| 10 | `warehouse.html` | Shared dependencies, timeouts, bulkheads |
| 11 | `order-ready.html` | Queues, pub/sub, offsets, replay |
| 12 | `premade-dough.html` | Caching, TTL, eviction, stampedes |
| 13 | `part-time-staff.html` | Autoscaling and cost |
| 14 | `central-kitchen.html` | Monolith or microservices |
| 15 | `city-outage.html` | Disaster recovery, RPO and RTO |
| 16 | `game-night.html` | Finale: a budget, incidents, twelve defences |

Lessons 17–18 show as "coming soon" on the hub. The folder keeps its
original name, `pizza-empire`, so the published address does not change.

These pages are copies of a Claude artifact. Changes made in one place do not
reach the other automatically.

The models are simplified for learning; times are sped up, and dollar figures
are illustrative.
