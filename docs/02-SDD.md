# System Design Document (SDD)
**Project:** PwaniBite Real-Time Food Delivery Management System

## 1. Three-Tier Modular Architecture
```mermaid
flowchart TB
    subgraph Clients["Presentation Tier (React 18 + Vite + Tailwind + Leaflet)"]
        C[Customer Web & Mobile PWA]
        V[Vendor Kitchen & Analytics Portal]
        R[Rider Dispatch & 5s GPS App]
    end

    subgraph API["Go Application Tier (Gin REST + Gorilla WebSocket — Dockerized)"]
        MW[Security Headers / CORS / JWT + RBAC Middleware]
        AUTH[Auth & DPA Module]
        CAT[Catalog & Menu Module]
        ORD[Order FSM & Payment Module]
        DISP[PostGIS Dispatch & WS Hub]
        SUP[Reviews, Support & Analytics]
    end

    subgraph Data["Persistence, Caching & External Integrations"]
        PG[(PostgreSQL 17 + PostGIS)]
        RD[(Redis 7 Cache)]
        MP[Safaricom M-Pesa Daraja 2.0]
        SMTP[SMTP HTML Receipt Mailer]
        OSM[OpenStreetMap / Leaflet]
    end

    C & V & R <--> MW
    MW --> AUTH & CAT & ORD & DISP & SUP
    AUTH & CAT & ORD & DISP & SUP --> PG
    CAT & DISP --> RD
    ORD --> MP
    ORD --> SMTP
    C --> OSM
```

## 2. Order Finite State Machine (FSM)
```mermaid
stateDiagram-v2
    [*] --> AWAITING_PAYMENT : Customer Initiates Checkout
    AWAITING_PAYMENT --> PAID : M-Pesa Callback (ResultCode=0) or Card Token Approved
    AWAITING_PAYMENT --> CANCELLED : Payment Failed / Timed Out
    PAID --> PREPARING : Vendor Accepts Order
    PAID --> CANCELLED : Vendor Rejects Order
    PREPARING --> READY : Kitchen Marks Ready (Triggers PostGIS Nearest-Rider Dispatch)
    READY --> IN_TRANSIT : Rider Confirms Pickup (Starts 5s Live GPS Stream)
    IN_TRANSIT --> DELIVERED : Rider Confirms Drop-Off (Triggers Kenya DPA PII Redaction)
    DELIVERED --> [*]
```

## 3. Asynchronous M-Pesa Idempotency & Receipt Sequence
```mermaid
sequenceDiagram
    actor C as Customer
    participant API as Go API Server
    participant PG as PostgreSQL (ACID)
    participant MP as Safaricom Daraja API
    participant WS as WebSocket Hub
    participant MAIL as Async SMTP Goroutine

    C->>API: POST /api/v1/orders
    API->>PG: BEGIN TX -> Insert Order (AWAITING_PAYMENT) & Line Items
    API->>MP: POST /mpesa/stkpush/v1/processrequest
    MP-->>API: 200 OK (CheckoutRequestID)
    API->>PG: Insert Payment (PENDING, UNIQUE CheckoutRequestID) -> COMMIT
    API-->>C: 201 Created (Await M-Pesa PIN)
    MP->>API: POST /api/v1/payments/mpesa/callback
    API->>PG: BEGIN TX -> SELECT payment FOR UPDATE
    alt Payment already COMPLETED (Webhook Replay)
        API-->>MP: 200 OK (Idempotent No-Op)
    else ResultCode == 0
        API->>PG: Update Payment (COMPLETED) & Order (PAID) -> COMMIT
        API->>WS: Broadcast order:status_updated (PAID)
        API->>MAIL: go sendReceiptAsync(orderID, receipt)
        API-->>MP: 200 OK
    end
```

## 4. Relational & PostGIS Entity-Relationship Diagram
```mermaid
erDiagram
    USERS ||--o{ RESTAURANTS : owns
    USERS ||--o| RIDER_PROFILES : has
    USERS ||--o{ ORDERS : places
    RESTAURANTS ||--o{ MENU_ITEMS : offers
    RESTAURANTS ||--o{ ORDERS : receives
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_STATUS_HISTORY : audits
    ORDERS ||--o{ PAYMENTS : settles
    ORDERS ||--o| DELIVERIES : fulfills
    ORDERS ||--o| REVIEWS : rated_by
    ORDERS ||--o{ SUPPORT_TICKETS : raises
```
