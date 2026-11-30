import unittest
import re
from pathlib import Path


def _load_voice_helpers():
    voice_path = Path(__file__).resolve().parents[1] / "app" / "api" / "endpoints" / "voice.py"
    src = voice_path.read_text(encoding="utf-8")
    header = src.split("@router.post")[0]
    for stmt in (
        "from fastapi import APIRouter",
        "from app.schemas.voice import VoiceParseRequest, ParseResponse",
        "from app.services.gemini_service import call_gemini_async",
        "from app.core.config import settings",
        "from app.db.supabase_client import get_supabase",
        "router = APIRouter()",
    ):
        header = header.replace(stmt, "")
    ns = {"re": re}
    exec(header, ns)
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


if __name__ == "__main__":
    unittest.main()
