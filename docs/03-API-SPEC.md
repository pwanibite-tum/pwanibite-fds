# REST API & WebSocket Protocol Specification

**Base URL:** `/api/v1`  
**Authentication:** `Authorization: Bearer <JWT>`

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthz` | Public | Database (PostgreSQL/PostGIS) & Redis health probe |
| `POST` | `/api/v1/auth/register` | Public | Create account with bcrypt (cost 12) and DPA consent |
| `POST` | `/api/v1/auth/login` | Public | Issue JWT access token |
| `GET` | `/api/v1/auth/me` | Authenticated | Retrieve authenticated profile |
| `GET` | `/api/v1/restaurants?lat=&lng=` | Public | PostGIS proximity-sorted eateries (`ST_Distance`) |
| `GET` | `/api/v1/restaurants/:id/menu` | Public | Redis-cached restaurant menu |
| `POST` | `/api/v1/vendor/menu` | Vendor, Admin | Create menu item & invalidate Redis cache |
| `PATCH` | `/api/v1/vendor/menu/:id/stock` | Vendor, Admin | Toggle item stock + broadcast `menu:stock_updated` |
| `POST` | `/api/v1/orders` | Customer | Create `AWAITING_PAYMENT` order & trigger Daraja STK Push |
| `POST` | `/api/v1/orders/card` | Customer | Simulated tokenized card checkout (`PAID` + email receipt) |
| `GET` | `/api/v1/orders` | Authenticated | Role-scoped confirmed orders (DPA PII masked for riders) |
| `PATCH` | `/api/v1/orders/:id/status` | Vendor, Rider, Admin | FSM-guarded status transition + PostGIS auto-dispatch |
| `POST` | `/api/v1/payments/mpesa/callback` | Safaricom Webhook | Idempotent Daraja confirmation + async HTML email receipt |
| `GET` | `/api/v1/payments/mpesa/status/:id` | Authenticated | Fallback Daraja `stkpushquery` verification |
| `POST` | `/api/v1/rider/location` | Rider, Admin | Push 5-second live GPS to PostGIS, Redis & WebSocket room |
| `POST` | `/api/v1/reviews` | Customer | Verified buyer rating (delivered orders only) |
| `POST` | `/api/v1/support-tickets` | Authenticated | Log order-linked support ticket |
| `GET` | `/api/v1/vendor/analytics` | Vendor, Admin | SQL daily order counts, revenue, and top-selling items |

## WebSocket Rooms (`/ws?room=<room>`)
- `order:<order_id>` — Receives `order:status_updated` and `rider:location_update` (`lat`, `lng`).
- `vendor:<restaurant_id>` — Receives `order:status_updated` for live kitchen queue synchronization.
