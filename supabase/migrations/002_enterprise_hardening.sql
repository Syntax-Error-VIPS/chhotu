-- Chhotu Retail POS — Migration 002: Enterprise Hardening & Accounting Integrity
-- Adds token versioning, sequential FY invoices, CGST/SGST/IGST splits,
-- multi-batch inventory, stock adjustments, petty cash drawer movements,
-- supplier payments, customer credit limits, and online order tracking.

ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE products ADD COLUMN IF NOT EXISTS mrp NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS wholesale_price NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS low_stock_threshold NUMERIC(12, 3) NOT NULL DEFAULT 10;
ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE bills ADD COLUMN IF NOT EXISTS invoice_number TEXT DEFAULT '';
ALTER TABLE bills ADD COLUMN IF NOT EXISTS original_bill_id BIGINT REFERENCES bills(id) ON DELETE SET NULL;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS buyer_gstin TEXT DEFAULT '';
ALTER TABLE bills ADD COLUMN IF NOT EXISTS buyer_state_code TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_bills_original_bill ON bills (shop_id, original_bill_id) WHERE original_bill_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bills_shop_invoice_no ON bills (shop_id, invoice_number) WHERE invoice_number <> '';

ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_code TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_address TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_slot TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON orders (tracking_code) WHERE tracking_code <> '';

CREATE TABLE IF NOT EXISTS invoice_sequences (
  shop_id TEXT NOT NULL,
  fiscal_year TEXT NOT NULL,
  last_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (shop_id, fiscal_year)
);

CREATE OR REPLACE FUNCTION next_invoice_number(p_shop_id TEXT, p_fiscal_year TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  INSERT INTO invoice_sequences (shop_id, fiscal_year, last_seq)
  VALUES (p_shop_id, p_fiscal_year, 1)
  ON CONFLICT (shop_id, fiscal_year)
  DO UPDATE SET last_seq = invoice_sequences.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN 'INV/' || p_fiscal_year || '/' || LPAD(v_seq::TEXT, 4, '0');
END;
$$;

CREATE TABLE IF NOT EXISTS product_batches (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_no TEXT NOT NULL DEFAULT 'DEFAULT',
  qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (qty >= 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  expiry DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_batches_shop_prod ON product_batches (shop_id, product_id, expiry);

CREATE TABLE IF NOT EXISTS stock_adjustments (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  delta NUMERIC(12, 3) NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('damaged', 'expired', 'shrinkage', 'recount', 'sample')),
  note TEXT DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT 'Owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cash_movements (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shift_id BIGINT REFERENCES cash_shifts(id) ON DELETE SET NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('paid_out', 'cash_in', 'expense')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT 'Counter',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS supplier_payments (
  id BIGSERIAL PRIMARY KEY,
  shop_id TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  purchase_id BIGINT REFERENCES purchases(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  mode TEXT NOT NULL DEFAULT 'cash',
  note TEXT DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT 'Owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE invoice_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_payments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['invoice_sequences', 'product_batches', 'stock_adjustments', 'cash_movements', 'supplier_payments']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (shop_id = current_setting(''app.current_shop_id'', true)) WITH CHECK (shop_id = current_setting(''app.current_shop_id'', true))',
      t
    );
  END LOOP;
END $$;
