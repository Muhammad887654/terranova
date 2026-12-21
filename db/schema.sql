-- TERRANOVA database schema (PostgreSQL 14+)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('traveler','host','investor','admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('pending','confirmed','completed','cancelled','expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending','paid','failed','refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE order_status AS ENUM ('pending','paid','packed','shipped','delivered','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE package_tier AS ENUM ('LITE','PLUS','ELITE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id      text,
  email         text NOT NULL UNIQUE,
  name          text,
  phone         text,
  role          user_role NOT NULL DEFAULT 'traveler',
  locale        text NOT NULL DEFAULT 'id',
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz            -- hak hapus data (UU PDP)
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS clerk_id text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id) WHERE clerk_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS host_profiles (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  business_name text NOT NULL,
  bio           text,
  bank_account  text,
  verified      boolean NOT NULL DEFAULT false,
  verified_at   timestamptz
);

CREATE TABLE IF NOT EXISTS farms (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id       uuid NOT NULL REFERENCES users(id),
  name          text NOT NULL,
  slug          text NOT NULL UNIQUE,
  description   text,
  province      text NOT NULL,          -- mis. Bali, DI Yogyakarta
  city          text,
  latitude      numeric(9,6),
  longitude     numeric(9,6),
  commodities   text[] NOT NULL DEFAULT '{}',
  amenities     text[] NOT NULL DEFAULT '{}',
  images        text[] NOT NULL DEFAULT '{}',
  published     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_farms_province ON farms(province) WHERE published;

CREATE TABLE IF NOT EXISTS packages (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id       uuid NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  tier          package_tier NOT NULL,
  title         text NOT NULL,
  description   text,
  duration_days int NOT NULL DEFAULT 1,
  price_idr     bigint NOT NULL CHECK (price_idr > 0),  -- harga per orang
  max_guests    int NOT NULL DEFAULT 10,
  cancellation_policy text,
  published     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS availability_slots (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id    uuid NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  slot_date     date NOT NULL,
  capacity      int NOT NULL CHECK (capacity >= 0),
  booked        int NOT NULL DEFAULT 0 CHECK (booked >= 0),
  UNIQUE (package_id, slot_date),
  CHECK (booked <= capacity)
);

CREATE TABLE IF NOT EXISTS bookings (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code           text NOT NULL UNIQUE,            -- order_id ke Midtrans
  user_id        uuid NOT NULL REFERENCES users(id),
  package_id     uuid NOT NULL REFERENCES packages(id),
  slot_id        uuid NOT NULL REFERENCES availability_slots(id),
  guests         int NOT NULL CHECK (guests > 0),
  total_idr      bigint NOT NULL,
  commission_idr bigint NOT NULL,
  host_payout_idr bigint NOT NULL,
  status         booking_status NOT NULL DEFAULT 'pending',
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);

CREATE TABLE IF NOT EXISTS payments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    uuid REFERENCES bookings(id),
  order_id      uuid,                              -- untuk Harvest Box
  provider      text NOT NULL DEFAULT 'midtrans',
  provider_ref  text,
  snap_token    text,
  amount_idr    bigint NOT NULL,
  status        payment_status NOT NULL DEFAULT 'pending',
  raw_payload   jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (booking_id IS NOT NULL OR order_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id       uuid NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  name          text NOT NULL,
  description   text,
  unit          text NOT NULL DEFAULT 'box',
  price_idr     bigint NOT NULL CHECK (price_idr > 0),
  stock         int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  images        text[] NOT NULL DEFAULT '{}',
  published     boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS orders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  total_idr     bigint NOT NULL,
  status        order_status NOT NULL DEFAULT 'pending',
  shipping_address jsonb NOT NULL,
  courier       text,
  tracking_no   text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS order_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    uuid NOT NULL REFERENCES products(id),
  qty           int NOT NULL CHECK (qty > 0),
  unit_price_idr bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  plan          text NOT NULL DEFAULT 'SUBS',
  price_idr     bigint NOT NULL DEFAULT 199000,
  status        text NOT NULL DEFAULT 'active',
  current_period_end timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    uuid NOT NULL UNIQUE REFERENCES bookings(id),  -- 1 ulasan per booking selesai
  user_id       uuid NOT NULL REFERENCES users(id),
  farm_id       uuid NOT NULL REFERENCES farms(id),
  rating        int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS properties (   -- Fase 2: PropertyStay
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid NOT NULL REFERENCES users(id),
  title         text NOT NULL,
  description   text,
  province      text NOT NULL,
  price_idr     bigint NOT NULL,
  land_area_m2  numeric,
  legal_status  text,                    -- SHM/HGB, dll; wajib diverifikasi admin
  images        text[] NOT NULL DEFAULT '{}',
  status        text NOT NULL DEFAULT 'draft'
);
CREATE TABLE IF NOT EXISTS inquiries (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id   uuid REFERENCES properties(id),
  user_id       uuid REFERENCES users(id),
  type          text NOT NULL DEFAULT 'property',  -- property | invest_waitlist
  message       text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  channel       text NOT NULL,           -- email | whatsapp
  template      text NOT NULL,
  payload       jsonb,
  sent_at       timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
