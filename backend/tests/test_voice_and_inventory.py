import unittest
import re
import sys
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


class FastApiRouteIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import types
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

        demo = cls.client.post("/api/auth/demo")
        assert demo.status_code == 200
        cls.demo_headers = {"Authorization": f"Bearer {demo.json()['token']}"}

    def test_unauthenticated_routes_rejected(self):
        self.assertEqual(self.client.get("/api/products").status_code, 401)
        self.assertEqual(self.client.post("/api/bills", json={"customer_name": "Ramesh", "items": [], "total": 10}).status_code, 401)
        self.assertEqual(self.client.put("/api/auth/profile/shop_01", json={"name": "Hack"}).status_code, 401)

    def test_health_and_products_endpoints(self):
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "healthy")

        prods = self.client.get("/api/products", headers=self.demo_headers)
        self.assertEqual(prods.status_code, 200)
        self.assertEqual(len(prods.json()), 20)

        pub = self.client.get("/api/public/shop/shop_01")
        self.assertEqual(pub.status_code, 200)
        self.assertEqual(len(pub.json()["products"]), 20)

    def test_bill_ledger_order_and_validation(self):
        bill_resp = self.client.post(
            "/api/bills",
            headers=self.demo_headers,
            json={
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
            },
        )
        self.assertEqual(bill_resp.status_code, 200)
        bill = bill_resp.json()[0]
        self.assertEqual(bill["total"], 99.75)
        self.assertEqual(bill["payment_mode"], "split")
        self.assertEqual(bill["gst_amount"], 4.75)

        # Invalid negative total should fail Pydantic validation (422)
        bad_bill = self.client.post("/api/bills", headers=self.demo_headers, json={"customer_name": "Ramesh", "items": [], "total": -10})
        self.assertEqual(bad_bill.status_code, 422)

        led_resp = self.client.post(
            "/api/ledger",
            headers=self.demo_headers,
            json={
                "customer_name": "Ramesh",
                "amount": 150,
                "type": "payment",
                "note": "Cash paid",
            },
        )
        self.assertEqual(led_resp.status_code, 200)
        self.assertEqual(led_resp.json()["status"], "success")

        order_resp = self.client.post("/api/orders", json={
            "customer_name": "Sunita",
            "shop_id": "shop_01",
            "items": [{"name": "Atta", "qty": 2, "unit": "kg", "price": 96}],
            "total": 96
        })
        self.assertEqual(order_resp.status_code, 200)
        self.assertEqual(order_resp.json()[0]["customer_name"], "Sunita")

    def test_auth_isolation_otp_and_voice_endpoint(self):
        reg = self.client.post("/api/auth/register", json={
            "name": "Anita",
            "shopName": "Anita Store",
            "email": "anita@store.com",
            "phone": "9000011111",
            "password": "secret"
        })
        self.assertEqual(reg.status_code, 200)
        self.assertEqual(reg.json()["user"]["shopName"], "Anita Store")
        anita_headers = {"Authorization": f"Bearer {reg.json()['token']}"}

        # Shop profile cross-tenant write must be blocked
        forbidden = self.client.put("/api/auth/profile/shop_01", headers=anita_headers, json={"name": "Spoof"})
        self.assertEqual(forbidden.status_code, 403)

        # Bulk import + purchase into Anita's isolated shop store
        bulk = self.client.post("/api/products/bulk", headers=anita_headers, json={
            "items": [{"name": "Organic Honey", "price": 250, "unit": "bottle", "stock": 5}]
        })
        self.assertEqual(bulk.status_code, 200)
        self.assertEqual(bulk.json()["imported"], 1)

        # Demo shop must NOT see Organic Honey added to Anita Store
        demo_prods = self.client.get("/api/products", headers=self.demo_headers).json()
        self.assertFalse(any(p["name"] == "Organic Honey" for p in demo_prods))

        # OTP reset flow
        otp_req = self.client.post("/api/auth/request-otp", json={"identifier": "9000011111"})
        self.assertEqual(otp_req.status_code, 200)
        reset_res = self.client.post("/api/auth/reset-password", json={
            "identifier": "9000011111",
            "otp": otp_req.json()["demoOtp"],
            "new_password": "newsecret123",
        })
        self.assertEqual(reset_res.status_code, 200)

        login = self.client.post("/api/auth/login", json={
            "identifier": "9000011111",
            "password": "newsecret123"
        })
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["name"], "Anita")

        voice = self.client.post("/api/ai/parse-voice", headers=self.demo_headers, json={"rawText": "2 kg sugar"})
        self.assertEqual(voice.status_code, 200)
        self.assertEqual(voice.json()["totalAmount"], 100.0)

        misc = self.client.post("/api/ai/parse-voice", headers=self.demo_headers, json={"rawText": "what is your name"})
        self.assertEqual(misc.status_code, 200)
        self.assertEqual(misc.json()["intent"], "assistant_reply")
        self.assertEqual(misc.json()["totalAmount"], 0.0)
        self.assertEqual(misc.json()["items"], [])

        mixed = self.client.post("/api/ai/parse-voice", headers=self.demo_headers, json={"rawText": "2 kg sugar aur 1 kg paneer aur 2 pizza"})
        self.assertEqual(mixed.status_code, 200)
        self.assertEqual(mixed.json()["intent"], "billing")
        self.assertEqual(mixed.json()["totalAmount"], 100.0)
        self.assertEqual(mixed.json()["unavailableItems"], ["Paneer", "Pizza"])

        only_missing = self.client.post("/api/ai/parse-voice", headers=self.demo_headers, json={"rawText": "2 kg paneer"})
        self.assertEqual(only_missing.status_code, 200)
        self.assertEqual(only_missing.json()["intent"], "unavailable")
        self.assertEqual(only_missing.json()["totalAmount"], 0.0)
        self.assertEqual(only_missing.json()["unavailableItems"], ["Paneer"])


if __name__ == "__main__":
    unittest.main()
