# Cloud Deployment Runbook & User Manual

## Production Cloud Architecture ($0/Month Academic Tier)
1. **PostgreSQL + PostGIS:** Neon (`neon.tech`) — run `backend/migrations/000001_init_schema.up.sql`, then seed via `DATABASE_URL="..." go run ./cmd/seed`.
2. **Redis Cache:** Upstash (`upstash.com`) — copy `rediss://` URL.
3. **Go REST & WebSocket API:** Render (`render.com`) — Docker Web Service (`Root Directory: backend`, `Health Check: /healthz`).
4. **React Web App:** Vercel (`vercel.com`) — Vite project (`Root Directory: frontend`, SPA rewrite in `frontend/vercel.json`).

## User Manual Summary
- **Customer:** Tap a kitchen -> filter categories -> add dishes -> tap **Basket** -> choose M-Pesa or Card -> tap **Orders** to watch live map tracking, submit a verified rating, or tap **Help** to file an order-linked support ticket.
- **Vendor:** Sign in as `vendor@tumfds.ac.ke` -> advance paid orders (`PAID -> PREPARING -> READY`) -> toggle item stock live -> review revenue totals.
- **Rider:** Sign in as `rider@tumfds.ac.ke` -> confirm pickup (`IN_TRANSIT`) -> click **Start 5s Live GPS** -> click **Mark Delivered** (customer PII masks automatically).
