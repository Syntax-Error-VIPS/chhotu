import os
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _load_voice_helpers():
    from typing import Optional
    voice_path = BACKEND_DIR / "app" / "api" / "endpoints" / "voice.py"
    src = voice_path.read_text(encoding="utf-8")
    header = src.split("def _load_shop_voice_context")[0]
    cleaned_lines = []
    for line in header.splitlines():
        s = line.strip()
        if s.startswith(("import ", "from ", "router =")):
            continue
        cleaned_lines.append(line)
    ns = {"re": re, "Optional": Optional}
    exec("\n".join(cleaned_lines), ns)
    return ns


class VoiceParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ns = _load_voice_helpers()
        cls.catalog = cls.ns["DEFAULT_CATALOG"]
        cls.customers = [
            {"id": 1, "name": "Ramesh", "balance": 350},
            {"id": 2, "name": "Mohan", "balance": 150},
        ]

    def test_catalog_has_20_items(self):
        self.assertEqual(len(self.catalog), 20)

    def test_billing_price_and_quantity_variants(self):
        parse = self.ns["_parse_locally"]
        self.assertEqual(parse("20 ki chini", self.catalog), [{"name": "Sugar", "qty": 0.4, "unit": "kg", "price": 20.0}])
        self.assertEqual(parse("2 kg sugar", self.catalog), [{"name": "Sugar", "qty": 2.0, "unit": "kg", "price": 100.0}])
        self.assertEqual(parse("दो किलो चीनी", self.catalog), [{"name": "Sugar", "qty": 2.0, "unit": "kg", "price": 100.0}])
        self.assertEqual(parse("500 gram sugar", self.catalog), [{"name": "Sugar", "qty": 0.5, "unit": "kg", "price": 25.0}])
        self.assertEqual(parse("3 packet kurkure", self.catalog), [{"name": "Kurkure", "qty": 3.0, "unit": "packet", "price": 60.0}])

    def test_fuzzy_and_dynamic_catalog_matching(self):
        parse = self.ns["_parse_locally"]
        fuzzy = parse("2 kg chaval", self.catalog)
        self.assertEqual(fuzzy[0]["name"], "Basmati Rice")
        self.assertEqual(fuzzy[0]["qty"], 2.0)

        custom_cat = self.catalog + [{"name": "Desi Ghee", "hindi_name": "देसी घी", "price": 600, "unit": "kg", "stock": 5}]
        dyn = parse("1 kg desi ghee", custom_cat)
        self.assertEqual(dyn, [{"name": "Desi Ghee", "qty": 1.0, "unit": "kg", "price": 600.0}])

    def test_udhaar_add_and_repayment(self):
        parse_udhaar = self.ns["_parse_udhaar"]
        add_res = parse_udhaar("Ramesh ke 200 udhaar likho", self.catalog, self.customers)
        self.assertEqual(add_res["intent"], "udhaar_add")
        self.assertEqual(add_res["customerName"], "Ramesh")
        self.assertEqual(add_res["totalAmount"], 200.0)

        pay_res = parse_udhaar("Ramesh ne 150 diye", self.catalog, self.customers)
        self.assertEqual(pay_res["intent"], "udhaar_repayment")
        self.assertEqual(pay_res["customerName"], "Ramesh")
        self.assertEqual(pay_res["totalAmount"], 150.0)

        clear_res = parse_udhaar("clear Ramesh udhaar", self.catalog, self.customers)
        self.assertEqual(clear_res["intent"], "udhaar_repayment")
        self.assertEqual(clear_res["totalAmount"], 350.0)

    def test_navigation_query_and_restock(self):
        parse_nav = self.ns["_parse_navigation_or_query"]
        self.assertEqual(parse_nav("stock dikhao", self.catalog, self.customers)["intent"], "navigate_stock")
        self.assertEqual(parse_nav("udhaar kholo", self.catalog, self.customers)["intent"], "navigate_udhaar")
        self.assertEqual(parse_nav("aaj ki sale kitni hai", self.catalog, self.customers)["intent"], "query_sales")
        q_u = parse_nav("Ramesh ka udhaar kitna hai", self.catalog, self.customers)
        self.assertEqual(q_u["intent"], "query_udhaar")
        self.assertEqual(q_u["customerName"], "Ramesh")
        restock = parse_nav("10 kg atta stock mein add karo", self.catalog, self.customers)
        self.assertEqual(restock["intent"], "stock_addition")
        self.assertEqual(restock["items"][0]["qty"], 10.0)

    def test_miscellaneous_and_unavailable_items(self):
        parse_nav = self.ns["_parse_navigation_or_query"]
        parse_missing = self.ns["_parse_locally_with_missing"]

        name_q = parse_nav("what is your name", self.catalog, self.customers)
        self.assertEqual(name_q["intent"], "assistant_reply")
        self.assertEqual(name_q["items"], [])
        self.assertEqual(name_q["totalAmount"], 0.0)

        hello = parse_nav("hello", self.catalog, self.customers)
        self.assertEqual(hello["intent"], "assistant_reply")
        self.assertEqual(hello["totalAmount"], 0.0)

        # "pasta" must NOT fuzzy-match "paste" (Toothpaste)
        pasta_items, pasta_missing = parse_missing("2 kg pasta", self.catalog)
        self.assertEqual(pasta_items, [])
        self.assertEqual(pasta_missing, ["Pasta"])

        # Mixed available + unavailable items
        mixed_items, mixed_missing = parse_missing("2 kg sugar aur 1 kg paneer aur 2 packet kurkure", self.catalog)
        self.assertEqual(len(mixed_items), 2)
        self.assertEqual(sum(it["price"] for it in mixed_items), 140.0)
        self.assertEqual(mixed_missing, ["Paneer"])


        # Bare pack qty ("12 Parle-G") -> 12 packets = Rs. 120
        packs = self.ns["_parse_locally"]("12 Parle-G", self.catalog)
        self.assertEqual(packs, [{"name": "Parle-G", "qty": 12.0, "unit": "packet", "price": 120.0}])

        # Insufficient stock (Sugar stock is 25, requesting 30 kg)
        over_items, over_missing = parse_missing("30 kg sugar", self.catalog)
        self.assertEqual(over_items, [])
        self.assertTrue(any("Sugar" in m and "25" in m for m in over_missing))

    def test_billing_customer_name_and_phone_extraction(self):
        extract = self.ns["_extract_billing_customer"]
        parse_missing = self.ns["_parse_locally_with_missing"]

        cname, cphone, item_txt = extract("Priya ke liye 2 kg sugar", self.catalog, self.customers)
        self.assertEqual(cname, "Priya")
        self.assertEqual(cphone, "")
        items, missing = parse_missing(item_txt, self.catalog)
        self.assertEqual(missing, [])
        self.assertEqual(items[0]["name"], "Sugar")

        cname2, cphone2, item_txt2 = extract("make bill for Ankit 9811223344 2 packet Maggi", self.catalog, self.customers)
        self.assertEqual(cname2, "Ankit")
        self.assertEqual(cphone2, "9811223344")
        items2, missing2 = parse_missing(item_txt2, self.catalog)
        self.assertEqual(missing2, [])
        self.assertEqual(items2[0]["name"], "Maggi")

        cname3, cphone3, item_txt3 = extract("2 kg sugar", self.catalog, self.customers)
        self.assertEqual(cname3, "Cash Customer")
        self.assertEqual(cphone3, "")


class FastApiRouteIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import types
        os.environ["LOCAL_DB_PATH"] = ":memory:"
        # Provide lightweight stub if optional supabase package isn't installed locally
        if "supabase" not in sys.modules:
            stub = types.ModuleType("supabase")
            stub.Client = object
            stub.create_client = lambda url, key: (_ for _ in ()).throw(RuntimeError("No live supabase in unit test"))
            sys.modules["supabase"] = stub

        from fastapi.testclient import TestClient
        from app.main import app
        from app.core.security import rate_limiter
        rate_limiter.reset()
        cls.client = TestClient(app)

        reg = cls.client.post("/api/auth/register", json={
            "name": "Vikram Sharma",
            "shopName": "Sharma Mart",
            "email": "vikram@sharmamart.in",
            "phone": "9811122233",
            "password": "strongpassword",
        })
        assert reg.status_code == 200
        cls.owner_token = reg.json()["token"]
        cls.refresh_token = reg.json()["refreshToken"]
        cls.owner_shop_id = reg.json()["user"]["shopId"]
        cls.owner_headers = {"Authorization": f"Bearer {cls.owner_token}"}

    def test_unauthenticated_routes_rejected(self):
        self.assertEqual(self.client.get("/api/products").status_code, 401)
        self.assertEqual(self.client.post("/api/bills", json={"customer_name": "Ramesh", "items": [], "total": 10}).status_code, 401)
        self.assertEqual(self.client.put(f"/api/auth/profile/{self.owner_shop_id}", json={"name": "Hack"}).status_code, 401)

    def test_starter_kit_products_and_public_store(self):
        ramesh_login = self.client.post("/api/auth/login", json={"identifier": "9876543210", "password": "password123"})
        self.assertEqual(ramesh_login.status_code, 200)
        self.assertEqual(ramesh_login.json()["user"]["shopId"], "shop_01")
        ramesh_prods = self.client.get("/api/products", headers={"Authorization": f"Bearer {ramesh_login.json()['token']}"})
        self.assertEqual(ramesh_prods.status_code, 200)
        self.assertEqual(len(ramesh_prods.json()), 20)

        empty_prods = self.client.get("/api/products", headers=self.owner_headers)
        self.assertEqual(empty_prods.status_code, 200)
        self.assertEqual(len(empty_prods.json()), 0)

        starter = self.client.post("/api/products/starter-kit", headers=self.owner_headers)
        self.assertEqual(starter.status_code, 200)
        self.assertEqual(starter.json()["imported"], 20)

        prods = self.client.get("/api/products", headers=self.owner_headers)
        self.assertEqual(len(prods.json()), 20)

        pub = self.client.get(f"/api/public/shop/{self.owner_shop_id}")
        self.assertEqual(pub.status_code, 200)
        self.assertEqual(len(pub.json()["products"]), 20)

    def test_bill_idempotency_ledger_shift_and_rbac(self):
        opened = self.client.post("/api/shifts/open", headers=self.owner_headers, json={"opening_float": 500})
        self.assertEqual(opened.status_code, 200)

        bill_payload = {
            "customer_name": "Ramesh",
            "items": [{"name": "Sugar", "qty": 2, "unit": "kg", "price": 100}],
            "subtotal": 100,
            "discount": 5,
            "gst_rate": 5,
            "gst_amount": 4.75,
            "total": 99.75,
            "payment_mode": "split",
            "paid_amount": 50,
            "udhaar_amount": 49.75,
        }
        b1 = self.client.post("/api/bills", headers={**self.owner_headers, "X-Idempotency-Key": "idem-bill-1"}, json=bill_payload)
        b2 = self.client.post("/api/bills", headers={**self.owner_headers, "X-Idempotency-Key": "idem-bill-1"}, json=bill_payload)
        self.assertEqual(b1.status_code, 200)
        self.assertEqual(b1.json()[0]["id"], b2.json()[0]["id"])

        closed = self.client.post("/api/shifts/close", headers=self.owner_headers, json={"counted_cash": 550})
        self.assertEqual(closed.status_code, 200)
        self.assertEqual(closed.json()["expected_cash"], 550.0)
        self.assertEqual(closed.json()["variance"], 0.0)

        # Cashier RBAC check
        staff_res = self.client.post("/api/staff", headers=self.owner_headers, json={"name": "Raju Cashier", "role": "cashier", "pin": "4321"})
        self.assertEqual(staff_res.status_code, 200)
        switch_res = self.client.post("/api/staff/switch-pin", headers=self.owner_headers, json={"pin": "4321"})
        self.assertEqual(switch_res.status_code, 200)
        self.assertIn("refreshToken", switch_res.json())
        cashier_headers = {"Authorization": f"Bearer {switch_res.json()['token']}"}
        deny_del = self.client.delete(f"/api/bills/{b1.json()[0]['id']}", headers=cashier_headers)
        self.assertEqual(deny_del.status_code, 403)
        deny_prod = self.client.post("/api/products", headers=cashier_headers, json={"name": "Hack", "price": 1, "stock": 1})
        self.assertEqual(deny_prod.status_code, 403)

        audit = self.client.get("/api/audit-logs", headers=self.owner_headers)
        self.assertEqual(audit.status_code, 200)
        self.assertGreater(len(audit.json()), 0)

    def test_refresh_otp_and_tenant_isolation(self):
        refreshed = self.client.post("/api/auth/refresh", json={"refreshToken": self.refresh_token})
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn("token", refreshed.json())
        self.assertIn("refreshToken", refreshed.json())
        # Old refresh token should be rotated/revoked once used
        replay = self.client.post("/api/auth/refresh", json={"refreshToken": self.refresh_token})
        self.assertEqual(replay.status_code, 401)
        self.refresh_token = refreshed.json()["refreshToken"]

        reg2 = self.client.post("/api/auth/register", json={
            "name": "Anita",
            "shopName": "Anita Store",
            "email": "anita@store.com",
            "phone": "9000011111",
            "password": "secret"
        })
        self.assertEqual(reg2.status_code, 200)
        anita_headers = {"Authorization": f"Bearer {reg2.json()['token']}"}

        forbidden = self.client.put(f"/api/auth/profile/{self.owner_shop_id}", headers=anita_headers, json={"name": "Spoof"})
        self.assertEqual(forbidden.status_code, 403)

        otp_req = self.client.post("/api/auth/request-otp", json={"identifier": "9000011111"})
        self.assertEqual(otp_req.status_code, 200)
        reset_res = self.client.post("/api/auth/reset-password", json={
            "identifier": "9000011111",
            "otp": otp_req.json()["devVerificationCode"],
            "new_password": "newsecret123",
        })
        self.assertEqual(reset_res.status_code, 200)

        voice = self.client.post("/api/ai/parse-voice", headers=self.owner_headers, json={"rawText": "2 kg sugar"})
        self.assertEqual(voice.status_code, 200)
        self.assertEqual(voice.json()["totalAmount"], 100.0)

    def test_enterprise_billing_returns_suppliers_wastage_and_logout_all(self):
        # Ensure catalog has Sugar at Rs. 50/kg and Oil at 5% GST
        self.client.post("/api/products/starter-kit", headers=self.owner_headers)

        # Server-side price & CGST/SGST reconciliation (client submits tampered total=1, server fixes)
        tampered = self.client.post("/api/bills", headers=self.owner_headers, json={
            "customer_name": "Karan",
            "items": [{"name": "Sugar", "qty": 2, "unit": "kg", "price": 1}],
            "discount": 0,
            "gst_rate": 5,
            "total": 1,
            "payment_mode": "cash",
        })
        self.assertEqual(tampered.status_code, 200)
        created_bill = tampered.json()[0]
        self.assertEqual(created_bill["subtotal"], 100.0)
        self.assertEqual(created_bill["gst_amount"], 5.0)
        self.assertEqual(created_bill["cgst_amount"], 2.5)
        self.assertEqual(created_bill["sgst_amount"], 2.5)
        self.assertEqual(created_bill["total"], 105.0)
        self.assertTrue(str(created_bill["invoice_number"]).startswith("INV/"))

        # Partial return (1 kg out of 2 kg) allowed; second return of remaining 1 kg allowed; third rejected (over-return)
        ret1 = self.client.post("/api/bills", headers=self.owner_headers, json={
            "customer_name": "Karan",
            "items": [{"name": "Sugar", "qty": 1, "unit": "kg", "price": 50}],
            "total": 50,
            "payment_mode": "cash",
            "is_return": True,
            "original_bill_id": created_bill["id"],
        })
        self.assertEqual(ret1.status_code, 200)
        ret_over = self.client.post("/api/bills", headers=self.owner_headers, json={
            "customer_name": "Karan",
            "items": [{"name": "Sugar", "qty": 2, "unit": "kg", "price": 100}],
            "total": 100,
            "payment_mode": "cash",
            "is_return": True,
            "original_bill_id": created_bill["id"],
        })
        self.assertEqual(ret_over.status_code, 400)

        # Purchase & Supplier Khata payable tracking
        pur = self.client.post("/api/purchases", headers=self.owner_headers, json={
            "supplier_name": "Mahalaxmi Wholesale",
            "invoice_no": "MW-88",
            "items": [{"name": "Sugar", "qty": 10, "cost_price": 42, "unit": "kg"}],
            "total_amount": 420,
            "paid_amount": 120,
        })
        self.assertEqual(pur.status_code, 200)
        sups = self.client.get("/api/suppliers", headers=self.owner_headers).json()
        mahalaxmi = next(s for s in sups["suppliers"] if s["supplier_name"] == "Mahalaxmi Wholesale")
        self.assertEqual(mahalaxmi["balance_due"], 300.0)
        pay = self.client.post("/api/suppliers/pay", headers=self.owner_headers, json={
            "supplier_name": "Mahalaxmi Wholesale",
            "amount": 200,
            "mode": "upi",
        })
        self.assertEqual(pay.status_code, 200)
        sups_after = self.client.get("/api/suppliers", headers=self.owner_headers).json()
        mahalaxmi_after = next(s for s in sups_after["suppliers"] if s["supplier_name"] == "Mahalaxmi Wholesale")
        self.assertEqual(mahalaxmi_after["balance_due"], 100.0)

        # Stock adjustment & backup export
        sugar = next(p for p in self.client.get("/api/products", headers=self.owner_headers).json() if p["name"] == "Sugar")
        adj = self.client.post("/api/stock-adjustments", headers=self.owner_headers, json={
            "product_id": sugar["id"],
            "delta": -1,
            "reason": "damaged",
            "note": "Torn sack",
        })
        self.assertEqual(adj.status_code, 200)

        backup = self.client.get("/api/backup/export", headers=self.owner_headers)
        self.assertEqual(backup.status_code, 200)
        self.assertIn("products", backup.json())

        # Public order creation (server recomputes tampered total=1 back to Rs 50) & tracking lookup
        ord_res = self.client.post("/api/orders", json={
            "customer_name": "Meera",
            "phone": "9876543210",
            "items": [{"name": "Sugar", "qty": 1, "unit": "kg", "price": 1}],
            "total": 1,
            "shop_id": self.owner_shop_id,
        })
        self.assertEqual(ord_res.status_code, 200)
        self.assertEqual(ord_res.json()[0]["total"], 50.0)
        tcode = ord_res.json()[0]["tracking_code"]
        tracked = self.client.get(f"/api/public/order/{tcode}")
        self.assertEqual(tracked.status_code, 200)
        self.assertEqual(tracked.json()["status"], "Pending")

        # Customer create & atomic udhaar bill -> ledger sync
        cust_res = self.client.post("/api/customers", headers=self.owner_headers, json={"name": "Suresh Bhai", "phone": "9822334455"})
        self.assertEqual(cust_res.status_code, 200)
        udhaar_bill = self.client.post("/api/bills", headers=self.owner_headers, json={
            "customer_name": "Suresh Bhai",
            "customer_id": cust_res.json()["id"],
            "items": [{"name": "Sugar", "qty": 1, "unit": "kg", "price": 50}],
            "total": 50,
            "payment_mode": "udhaar",
        })
        self.assertEqual(udhaar_bill.status_code, 200)
        self.assertTrue(udhaar_bill.json()[0].get("ledger_synced"))
        custs_after = self.client.get("/api/customers", headers=self.owner_headers).json()
        suresh = next(c for c in custs_after if c["name"] == "Suresh Bhai")
        self.assertEqual(suresh["balance"], 50.0)

        # Global logout revokes existing token version immediately
        reg3 = self.client.post("/api/auth/register", json={
            "name": "Dev",
            "shopName": "Dev Counter",
            "email": "dev@counter.in",
            "phone": "9123456780",
            "password": "pass1234",
        })
        dev_headers = {"Authorization": f"Bearer {reg3.json()['token']}"}
        self.assertEqual(self.client.post("/api/auth/logout-all", headers=dev_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/products", headers=dev_headers).status_code, 401)



if __name__ == "__main__":
    unittest.main()
