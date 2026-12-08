# PwaniBite — Real-Time Web & Mobile-Ready Food Delivery Management System

**Technical University of Mombasa | Department of Computer Science & Information Technology**  
**Student:** Arusei Ian Kipkurui (`BTIT/803J/2023`)  
**Programme:** Bachelor of Technology in Information Communication Technology (Year 4 Capstone)

PwaniBite is a modular, real-time food delivery management platform engineered for independent Kenyan urban eateries in Mombasa (Tudor / Mombasa Island corridor). It bridges the gap between informal WhatsApp ordering and high-commission commercial aggregators.

## Core Architecture
- **Backend:** Go (Gin, pgx/v5, Gorilla WebSocket, bcrypt, JWT RBAC, structured `slog` JSON logging)
- **Database & Geospatial Engine:** PostgreSQL 17 + PostGIS (`GEOGRAPHY(POINT, 4326)`, `GiST` spatial indexes, `ST_DWithin` nearest-rider dispatch)
- **Caching:** Redis 7 (sub-2-second menu cache invalidation + live rider coordinate buffer)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Zustand, Leaflet + OpenStreetMap
- **Payments & Receipts:** Safaricom M-Pesa Daraja 2.0 (STK Push + idempotent callbacks + Sandbox fallback) + Tokenized Card Checkout + Automated HTML Email Receipts
- **Privacy Compliance:** Kenya Data Protection Act (2019) consent logging and automatic post-delivery PII masking for riders

## Quick Start (Single-Command Local Run — NFR-05)
```bash
# 1. Boot PostgreSQL + PostGIS and Redis
docker compose up -d

# 2. Seed Mombasa demo eateries, menus, and role accounts
cd backend && cp .env.example .env && go run ./cmd/seed

# 3. Start Go API (port 8080)
go run ./cmd/api

# 4. Start React Web App (port 5173)
cd ../frontend && npm install && npm run dev
```

## Demo Accounts (Password: `Password123!`)
| Role | Email | Capabilities |
| :--- | :--- | :--- |
| Customer | `student@tumfds.ac.ke` | Browse eateries, M-Pesa/Card checkout, live Leaflet map tracking, reviews, support tickets |
| Vendor | `vendor@tumfds.ac.ke` | Live kitchen queue (FSM transitions), menu CRUD, `< 2s` stock toggles, revenue analytics |
| Rider | `rider@tumfds.ac.ke` | PostGIS auto-dispatched deliveries, 5-second live GPS streaming, DPA-masked drop-off |
| Admin | `ian@tumfds.ac.ke` | Full multi-role oversight & platform analytics |

## Software Engineering Documentation Suite
- [`docs/01-SRS.md`](docs/01-SRS.md) — IEEE 830 Software Requirements Specification
- [`docs/02-SDD.md`](docs/02-SDD.md) — System Design Document (Architecture, PostGIS ERD, FSM & Sequence Diagrams)
- [`docs/03-API-SPEC.md`](docs/03-API-SPEC.md) & [`docs/openapi.yaml`](docs/openapi.yaml) — REST & WebSocket Contract
- [`docs/ADR-001-GO-POSTGRES-UPGRADE.md`](docs/ADR-001-GO-POSTGRES-UPGRADE.md) — Engineering Trade-Off Record (Go + PostgreSQL/PostGIS vs. Node + MongoDB)
- [`docs/04-TEST-SECURITY-PLAN.md`](docs/04-TEST-SECURITY-PLAN.md) & [`tests/load/peak_lunch.js`](tests/load/peak_lunch.js) — QA, k6 Load Testing & OWASP Audit
- [`docs/05-PILOT-EVALUATION-SUS.md`](docs/05-PILOT-EVALUATION-SUS.md) — Mombasa Pilot Protocol & System Usability Scale (SUS)
- [`docs/06-DEPLOYMENT-AND-USER-MANUAL.md`](docs/06-DEPLOYMENT-AND-USER-MANUAL.md) — Cloud Deployment Runbook & Role Manuals
