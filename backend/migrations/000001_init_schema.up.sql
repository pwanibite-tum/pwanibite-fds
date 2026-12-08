CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

CREATE TYPE user_role AS ENUM ('customer', 'vendor', 'rider', 'admin');
CREATE TYPE order_status AS ENUM ('AWAITING_PAYMENT', 'PLACED', 'PAID', 'PREPARING', 'READY', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED');
CREATE TYPE payment_state AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REVERSED');

-- 1. Users (with Kenya DPA 2019 consent timestamp)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'customer',
    dpa_consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Rider Profiles (PostGIS Geospatial Dispatch)
CREATE TABLE rider_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(40) NOT NULL DEFAULT 'motorbike',
    plate_number VARCHAR(30) DEFAULT '',
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    current_location GEOGRAPHY(POINT, 4326),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_rider_profiles_location ON rider_profiles USING GIST (current_location);

-- 3. Restaurants (Aligned with Frontend Onboarding + PostGIS)
CREATE TABLE restaurants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT DEFAULT '',
    cuisine_type VARCHAR(80) DEFAULT 'Swahili & Fast Food',
    contact_name VARCHAR(120) DEFAULT '',
    phone_number VARCHAR(20) DEFAULT '',
    city VARCHAR(80) NOT NULL DEFAULT 'Mombasa',
    post_code VARCHAR(30) DEFAULT '80100',
    street_address TEXT NOT NULL DEFAULT '',
    street_address_2 TEXT DEFAULT '',
    banner_url TEXT DEFAULT '',
    logo_url TEXT DEFAULT '',
    delivery_fee_kes NUMERIC(10,2) NOT NULL DEFAULT 100.00 CHECK (delivery_fee_kes >= 0),
    onboarding_step INT NOT NULL DEFAULT 3,
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    is_open BOOLEAN NOT NULL DEFAULT TRUE,
    avg_rating NUMERIC(3,2) NOT NULL DEFAULT 4.50,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_restaurants_location ON restaurants USING GIST (location);

-- 4. Menu Items
CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT DEFAULT '',
    category VARCHAR(80) NOT NULL,
    price_kes NUMERIC(10,2) NOT NULL CHECK (price_kes >= 0),
    image_url TEXT DEFAULT '',
    in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_menu_items_rest_stock ON menu_items (restaurant_id, in_stock);

-- 5. Orders
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES users(id),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id),
    status order_status NOT NULL DEFAULT 'PLACED',
    subtotal_kes NUMERIC(10,2) NOT NULL CHECK (subtotal_kes >= 0),
    delivery_fee_kes NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (delivery_fee_kes >= 0),
    total_kes NUMERIC(10,2) NOT NULL CHECK (total_kes >= 0),
    delivery_address TEXT NOT NULL,
    delivery_location GEOGRAPHY(POINT, 4326) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);
CREATE INDEX idx_orders_restaurant_status ON orders (restaurant_id, status);

-- 6. Order Line Items (Immutable Price Snapshot)
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES menu_items(id),
    item_name VARCHAR(150) NOT NULL,
    category VARCHAR(80) DEFAULT '',
    image_url TEXT DEFAULT '',
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price_kes NUMERIC(10,2) NOT NULL
);

-- 7. Order Status Audit Log
CREATE TABLE order_status_history (
    id BIGSERIAL PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    previous_status order_status,
    new_status order_status NOT NULL,
    changed_by UUID REFERENCES users(id),
    note TEXT DEFAULT '',
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Payments (Idempotent M-Pesa Daraja Ledger)
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id),
    provider VARCHAR(30) NOT NULL DEFAULT 'MPESA_DARAJA',
    checkout_request_id VARCHAR(120) UNIQUE NOT NULL,
    mpesa_receipt VARCHAR(60) UNIQUE,
    phone_number VARCHAR(20) NOT NULL,
    amount_kes NUMERIC(10,2) NOT NULL,
    state payment_state NOT NULL DEFAULT 'PENDING',
    raw_callback JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Deliveries
CREATE TABLE deliveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID UNIQUE NOT NULL REFERENCES orders(id),
    rider_id UUID REFERENCES users(id),
    last_location GEOGRAPHY(POINT, 4326),
    pickup_time TIMESTAMPTZ,
    dropoff_time TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_deliveries_rider_active ON deliveries (rider_id) WHERE dropoff_time IS NULL;

-- 10. Verified Buyer Reviews
CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID UNIQUE NOT NULL REFERENCES orders(id),
    customer_id UUID NOT NULL REFERENCES users(id),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id),
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Order-Linked Support Tickets (Proposal Module 6)
CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(60) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
