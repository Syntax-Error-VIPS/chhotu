-- Chhotu Retail POS — Production PostgreSQL / Supabase Migration
-- Multi-tenant schema with strict shop_id isolation, RLS, audit trail, shifts, and ACID RPCs.

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  gstin TEXT DEFAULT '',
  upi_id TEXT DEFAULT '',
  address TEXT DEFAULT '',
  state_code TEXT DEFAULT '07',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_members (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES users(shop_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'cashier')),
  pin_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  hindi_name TEXT DEFAULT '',
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  stock NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category TEXT NOT NULL DEFAULT 'Staples',
  expiry DATE,
  barcode TEXT,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  hsn_code TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_shop_name ON products (shop_id, name);
CREATE INDEX IF NOT EXISTS idx_products_shop_barcode ON products (shop_id, barcode);

CREATE TABLE IF NOT EXISTS customers (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT 'N/A',
  gstin TEXT DEFAULT '',
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_shop_name ON customers (shop_id, name);

CREATE TABLE IF NOT EXISTS bills (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  customer_id BIGINT REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL DEFAULT 'Cash Customer',
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'udhaar', 'split')),
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  udhaar_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tendered_amount NUMERIC(12, 2),
  change_returned NUMERIC(12, 2) DEFAULT 0,
  is_return BOOLEAN NOT NULL DEFAULT FALSE,
  cashier_name TEXT DEFAULT '',
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bills_idempotency ON bills (shop_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bills_shop_created ON bills (shop_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ledger (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  customer_id BIGINT REFERENCES customers(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('credit', 'payment')),
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledger_shop_cust ON ledger (shop_id, customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS purchases (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  invoice_no TEXT DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Completed', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cash_shifts (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  opened_by TEXT NOT NULL,
  closed_by TEXT DEFAULT '',
  opening_float NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expected_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  counted_cash NUMERIC(12, 2),
  variance NUMERIC(12, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  notes TEXT DEFAULT '',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL DEFAULT 'owner',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_shop_created ON audit_logs (shop_id, created_at DESC);

-- Enable Row-Level Security on every multi-tenant table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Policy expecting JWT claim `shop_id` when accessed directly via Supabase PostgREST
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['staff_members','products','customers','bills','ledger','purchases','orders','cash_shifts','audit_logs']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', tbl || '_shop_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (shop_id = NULLIF(COALESCE(current_setting(''app.current_shop_id'', true), current_setting(''request.jwt.claims'', true)::json->>''shopId'', ''''), '''')) WITH CHECK (shop_id = NULLIF(COALESCE(current_setting(''app.current_shop_id'', true), current_setting(''request.jwt.claims'', true)::json->>''shopId'', ''''), ''''));',
      tbl || '_shop_isolation',
      tbl
    );
  END LOOP;
END $$;

-- Atomic Bill + Stock Deduction RPC (ACID)
CREATE OR REPLACE FUNCTION create_bill_atomic(
  p_shop_id TEXT,
  p_customer_id BIGINT,
  p_customer_name TEXT,
  p_items JSONB,
  p_subtotal NUMERIC,
  p_discount NUMERIC,
  p_gst_rate NUMERIC,
  p_gst_amount NUMERIC,
  p_total NUMERIC,
  p_payment_mode TEXT,
  p_paid_amount NUMERIC,
  p_udhaar_amount NUMERIC,
  p_is_return BOOLEAN,
  p_cashier_name TEXT DEFAULT '',
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS bills
LANGUAGE plpgsql
AS $$
DECLARE
  v_bill bills;
  v_item JSONB;
  v_sign NUMERIC := CASE WHEN p_is_return THEN 1 ELSE -1 END;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_bill FROM bills WHERE shop_id = p_shop_id AND idempotency_key = p_idempotency_key LIMIT 1;
    IF FOUND THEN
      RETURN v_bill;
    END IF;
  END IF;

  INSERT INTO bills (
    shop_id, customer_id, customer_name, items, subtotal, discount,
    gst_rate, gst_amount, total, payment_mode, paid_amount, udhaar_amount,
    is_return, cashier_name, idempotency_key
  ) VALUES (
    p_shop_id, p_customer_id, p_customer_name, p_items, p_subtotal, p_discount,
    p_gst_rate, p_gst_amount, p_total, p_payment_mode, p_paid_amount, p_udhaar_amount,
    p_is_return, p_cashier_name, p_idempotency_key
  ) RETURNING * INTO v_bill;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    UPDATE products
    SET stock = GREATEST(0, stock + v_sign * COALESCE((v_item->>'qty')::NUMERIC, 0)),
        updated_at = NOW()
    WHERE shop_id = p_shop_id
      AND LOWER(name) = LOWER(COALESCE(v_item->>'name', ''));
  END LOOP;

  RETURN v_bill;
END;
$$;
