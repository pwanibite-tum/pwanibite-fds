# Software Requirements Specification (IEEE Std 830)
**Project:** Design and Implementation of a Real-Time Web and Mobile Food Delivery Management System (PwaniBite)  
**Author:** Arusei Ian Kipkurui (`BTIT/803J/2023`) — Technical University of Mombasa

## 1. System Actors
1. **Customer:** Discovers nearby eateries via geospatial proximity, builds carts, pays via M-Pesa Express or Tokenized Card, receives HTML email receipts, tracks live rider GPS, submits verified reviews, and raises order-linked support tickets.
2. **Vendor (Restaurant Operator):** Manages eatery profile, menu CRUD, real-time stock toggles (`< 2s` sync), kitchen order queue (FSM-enforced), and SQL revenue analytics.
3. **Delivery Rider:** Receives PostGIS auto-dispatched orders, streams live GPS coordinates every 5 seconds while in transit, and confirms drop-off under Kenya DPA (2019) PII masking rules.
4. **System Administrator:** Monitors platform-wide orders, revenue aggregations, support tickets, and role operations.

## 2. Functional Requirements Traceability Matrix
| ID | Module | Requirement | Verification Target | Implementation Proof |
| :--- | :--- | :--- | :--- | :--- |
| FR-01 | Identity & RBAC | Registration with DPA consent, bcrypt hashing, JWT auth, RBAC middleware | Unauthorized roles return HTTP 403 | `handler/auth.go`, `middleware/auth.go` |
| FR-02 | Menu Catalog | Vendor CRUD, category filter, instant out-of-stock toggle | Client sync `< 2s` via Redis eviction + WS | `handler/catalog.go` |
| FR-03 | Order Lifecycle | Atomic cart checkout + strict FSM enforcement | 100% valid transitions enforced | `domain/order_fsm.go`, `order_fsm_test.go` |
| FR-04 | Payments & Receipts | M-Pesa Daraja STK Push + idempotent callback + simulated tokenized card + HTML email receipt | Zero duplicate payments on replay | `handler/order.go`, `handler/card_and_support.go`, `mailer/smtp.go` |
| FR-05 | Dispatch & GPS | PostGIS nearest-rider lookup (`ST_DWithin`) + live GPS streaming | Map updates every 5s in transit | `handler/dispatch.go`, `RiderPortal.tsx`, `LiveTrackingMap.tsx` |
| FR-06 | Reviews, Tickets & Analytics | Verified post-delivery ratings, order-linked support tickets, SQL revenue dashboards | Totals match PostgreSQL aggregations | `handler/order.go`, `handler/card_and_support.go` |

## 3. Non-Functional Requirements (ISO/IEC 25010)
- **NFR-01 Performance:** Median REST API latency `< 250 ms` at 100 concurrent virtual users (`tests/load/peak_lunch.js`); error rate `< 1%`.
- **NFR-02 Security:** `bcrypt` cost 12 password hashing, HTTPS/TLS transport, parameterized SQL (`pgx/v5`), OWASP security headers, `0` Critical/High vulnerabilities.
- **NFR-03 Data Privacy (Kenya DPA 2019):** Explicit consent timestamp stored in `users.dpa_consent_at`; `Order.MaskPIIForRider()` redacts customer phone & coordinates post-delivery.
- **NFR-04 Usability:** Mobile-first responsive UI targeting mean pilot SUS score `>= 75/100`.
- **NFR-05 Maintainability:** Clean Architecture Go packages, OpenAPI 3.0 spec (`docs/openapi.yaml`), CI pipeline, and Docker reproducibility.
