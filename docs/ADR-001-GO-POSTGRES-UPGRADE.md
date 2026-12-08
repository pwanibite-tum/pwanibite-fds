# ADR-001: Upgrading Backend & Persistence Layer to Go and PostgreSQL + PostGIS

**Status:** Accepted (Implemented in Final Artifact)  
**Context:** The initial proposal specified Node.js/Express + Socket.IO + MongoDB (`2dsphere`). During Phase 2 architectural design, two critical engineering risks emerged around financial consistency and concurrent telemetry:
1. **Financial Ledger Integrity (M-Pesa Idempotency):** Asynchronous mobile-money webhooks require strict ACID transactions, row-level locking (`SELECT ... FOR UPDATE`), exact `NUMERIC(10,2)` currency precision, and foreign-key referential integrity across `orders`, `order_items`, and `payments`.
2. **Real-Time Concurrency Under Meal-Hour Peaks:** Compiled Go goroutines handle concurrent WebSocket rooms and high-frequency 5-second rider GPS streams with lower memory overhead and tighter P95 tail latency than a single-threaded JS event loop.

## Decision
- Replaced Node.js/Express + Socket.IO with **Go + Gin + Gorilla WebSocket** structured via Clean Architecture.
- Replaced MongoDB (`2dsphere`) with **PostgreSQL 17 + PostGIS** (`GEOGRAPHY(POINT, 4326)` with `GiST` spatial indexing and `ST_DWithin` / `ST_Distance` queries).
- Retained **React (Vite + Tailwind CSS)**, **Redis**, **Safaricom M-Pesa Daraja 2.0**, **Leaflet/OpenStreetMap**, **Docker**, and **GitHub Actions** as proposed.

## Consequences
- Eliminates floating-point billing drift and duplicate payment race conditions via PostgreSQL unique constraints and transactional locks.
- Preserves 100% of Functional Requirements (FR-01 to FR-06) and improves Non-Functional Performance (NFR-01) well below the 250 ms median latency target.
