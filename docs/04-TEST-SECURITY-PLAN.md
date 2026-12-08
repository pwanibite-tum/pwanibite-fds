# Software Verification, Load Testing & Security Plan

| Level | Tool | Scope | Acceptance Criterion | Command |
| :--- | :--- | :--- | :--- | :--- |
| 1. Unit Testing | `go test -v -race` | Order FSM guards, phone normalization, DPA PII masking | 0 failures; race-free | `cd backend && go test -v -race ./...` |
| 2. Integration Testing | `curl` / Postman + Docker | PostGIS `ST_Distance`, Redis cache hit/eviction, M-Pesa callback replay idempotency | Duplicate callback returns `200` with 0 duplicate charges | Replay `POST /api/v1/dev/mpesa/simulate-callback` twice |
| 3. End-to-End (E2E) | Browser Multi-Role Walkthrough | Customer Checkout -> Vendor Kitchen -> PostGIS Dispatch -> Rider 5s GPS -> DPA Redaction | Full flow completes without manual DB edits | Run across `student`, `vendor`, `rider` accounts |
| 4. Load Testing | `k6` (`tests/load/peak_lunch.js`) | 100 concurrent virtual users simulating lunch peak | P50 latency `< 250 ms`; error rate `< 1%` | `k6 run tests/load/peak_lunch.js` |
| 5. Security Audit | `govulncheck`, `npm audit`, OWASP ZAP | Broken access control (403), SQL injection, security headers | `0` Critical or High findings | `npm audit --omit=dev` & ZAP baseline scan |
