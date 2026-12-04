-- Chhotu Retail POS — Migration 003: Security RLS Deny-by-Default & Atomic Udhaar+FEFO Billing

ALTER TABLE users ADD COLUMN IF NOT EXISTS logo_url TEXT DEFAULT '';
ALTER TABLE bills ADD COLUMN IF NOT EXISTS upi_ref TEXT DEFAULT '';
ALTER TABLE bills ADD COLUMN IF NOT EXISTS tax_inclusive BOOLEAN NOT NULL DEFAULT FALSE;

-- Repair any permissive COALESCE(..., shop_id) RLS policies to deny-by-default unless valid claim/context matches
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'staff_members', 'products', 'customers', 'bills', 'ledger',
    'purchases', 'orders', 'cash_shifts', 'audit_logs',
    'invoice_sequences', 'product_batches', 'stock_adjustments',
    'cash_movements', 'supplier_payments'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', tbl || '_shop_isolation', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (shop_id = NULLIF(COALESCE(NULLIF(current_setting(''app.current_shop_id'', true), ''''), NULLIF(current_setting(''request.jwt.claims'', true)::json->>''shopId'', '''')), '''')) WITH CHECK (shop_id = NULLIF(COALESCE(NULLIF(current_setting(''app.current_shop_id'', true), ''''), NULLIF(current_setting(''request.jwt.claims'', true)::json->>''shopId'', '''')), ''''));',
      tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS users_shop_isolation ON users;
CREATE POLICY users_shop_isolation ON users
  USING (shop_id = NULLIF(COALESCE(NULLIF(current_setting('app.current_shop_id', true), ''), NULLIF(current_setting('request.jwt.claims', true)::json->>'shopId', '')), ''))
  WITH CHECK (shop_id = NULLIF(COALESCE(NULLIF(current_setting('app.current_shop_id', true), ''), NULLIF(current_setting('request.jwt.claims', true)::json->>'shopId', '')), ''));

-- Atomic Full Bill RPC: Invoice Number + Strict Stock + FEFO Batch Deduction + Udhaar Ledger/Balance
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
  p_idempotency_key TEXT DEFAULT NULL,
  p_invoice_number TEXT DEFAULT '',
  p_original_bill_id BIGINT DEFAULT NULL,
  p_cgst_amount NUMERIC DEFAULT 0,
  p_sgst_amount NUMERIC DEFAULT 0,
  p_igst_amount NUMERIC DEFAULT 0,
  p_buyer_gstin TEXT DEFAULT '',
  p_buyer_state_code TEXT DEFAULT '',
  p_upi_ref TEXT DEFAULT '',
  p_tax_inclusive BOOLEAN DEFAULT FALSE
) RETURNS bills
LANGUAGE plpgsql
AS $$
DECLARE
  v_bill bills;
  v_item JSONB;
  v_sign NUMERIC := CASE WHEN p_is_return THEN 1 ELSE -1 END;
  v_prod products;
  v_qty NUMERIC;
  v_rem NUMERIC;
  v_batch RECORD;
  v_take NUMERIC;
  v_cust_id BIGINT := p_customer_id;
  v_cust_name TEXT := COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Cash Customer');
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_bill FROM bills WHERE shop_id = p_shop_id AND idempotency_key = p_idempotency_key LIMIT 1;
    IF FOUND THEN
      RETURN v_bill;
    END IF;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'qty')::NUMERIC, 0);
    SELECT * INTO v_prod
    FROM products
    WHERE shop_id = p_shop_id
      AND LOWER(name) = LOWER(COALESCE(v_item->>'name', ''))
    FOR UPDATE
    LIMIT 1;

    IF FOUND THEN
      IF NOT p_is_return AND v_prod.stock < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for % (only % left)', v_prod.name, v_prod.stock;
      END IF;
      UPDATE products
      SET stock = GREATEST(0, stock + v_sign * v_qty),
          updated_at = NOW()
      WHERE id = v_prod.id AND shop_id = p_shop_id;

      IF NOT p_is_return THEN
        v_rem := v_qty;
        FOR v_batch IN
          SELECT id, qty FROM product_batches
          WHERE shop_id = p_shop_id AND product_id = v_prod.id AND qty > 0
          ORDER BY expiry ASC NULLS LAST, created_at ASC
          FOR UPDATE
        LOOP
          EXIT WHEN v_rem <= 0;
          v_take := LEAST(v_batch.qty, v_rem);
          UPDATE product_batches SET qty = qty - v_take WHERE id = v_batch.id;
          v_rem := v_rem - v_take;
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  INSERT INTO bills (
    shop_id, customer_id, customer_name, invoice_number, original_bill_id,
    items, subtotal, discount, gst_rate, gst_amount,
    cgst_amount, sgst_amount, igst_amount, buyer_gstin, buyer_state_code,
    total, payment_mode, paid_amount, udhaar_amount, is_return,
    cashier_name, idempotency_key, upi_ref, tax_inclusive
  ) VALUES (
    p_shop_id, p_customer_id, v_cust_name, p_invoice_number, p_original_bill_id,
    p_items, p_subtotal, p_discount, p_gst_rate, p_gst_amount,
    p_cgst_amount, p_sgst_amount, p_igst_amount, p_buyer_gstin, p_buyer_state_code,
    p_total, p_payment_mode, p_paid_amount, p_udhaar_amount, p_is_return,
    p_cashier_name, p_idempotency_key, p_upi_ref, p_tax_inclusive
  ) RETURNING * INTO v_bill;

  IF NOT p_is_return AND p_payment_mode IN ('udhaar', 'split') AND p_udhaar_amount > 0 THEN
    IF v_cust_id IS NULL THEN
      SELECT id, name INTO v_cust_id, v_cust_name
      FROM customers
      WHERE shop_id = p_shop_id AND LOWER(name) = LOWER(v_cust_name)
      LIMIT 1;
    END IF;

    IF v_cust_id IS NULL THEN
      INSERT INTO customers (shop_id, name, phone, balance)
      VALUES (p_shop_id, v_cust_name, 'N/A', p_udhaar_amount)
      RETURNING id INTO v_cust_id;
    ELSE
      UPDATE customers
      SET balance = ROUND(balance + p_udhaar_amount, 2), updated_at = NOW()
      WHERE id = v_cust_id AND shop_id = p_shop_id;
    END IF;

    INSERT INTO ledger (shop_id, customer_id, customer_name, amount, type, note)
    VALUES (
      p_shop_id,
      v_cust_id,
      v_cust_name,
      p_udhaar_amount,
      'credit',
      'Bill ' || COALESCE(NULLIF(p_invoice_number, ''), '#' || v_bill.id::TEXT)
    );
  END IF;

  RETURN v_bill;
END;
$$;
