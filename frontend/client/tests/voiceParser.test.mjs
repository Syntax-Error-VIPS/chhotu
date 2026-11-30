import test from "node:test";
import assert from "node:assert/strict";
import { parseVoiceLocally } from "../src/utils/voiceParser.js";
import { getMockProducts, getMockCustomers } from "../src/data/mockData.js";

const products = getMockProducts();
const customers = getMockCustomers();

test("mock inventory contains 20 items", () => {
  assert.equal(products.length, 20);
});

test("parses billing rupee amount and kg quantity accurately", () => {
  const byPrice = parseVoiceLocally("20 ki chini", products, customers);
  assert.equal(byPrice.intent, "billing");
  assert.deepEqual(byPrice.items, [{ name: "Sugar", qty: 0.4, unit: "kg", price: 20 }]);

  const byQty = parseVoiceLocally("2 kg sugar", products, customers);
  assert.equal(byQty.intent, "billing");
  assert.deepEqual(byQty.items, [{ name: "Sugar", qty: 2, unit: "kg", price: 100 }]);
});

test("parses multi-item Hindi/Hinglish voice orders", () => {
  const res = parseVoiceLocally("20 ki chini aur 40 ka namak", products, customers);
  assert.equal(res.intent, "billing");
  assert.equal(res.items.length, 2);
  assert.equal(res.totalAmount, 60);
});

test("parses Udhaar add and repayment commands", () => {
  const addRes = parseVoiceLocally("Ramesh ke 200 udhaar likho", products, customers);
  assert.equal(addRes.intent, "udhaar_add");
  assert.equal(addRes.customerName, "Ramesh");
  assert.equal(addRes.totalAmount, 200);

  const payRes = parseVoiceLocally("Ramesh ne 150 diye", products, customers);
  assert.equal(payRes.intent, "udhaar_repayment");
  assert.equal(payRes.customerName, "Ramesh");
  assert.equal(payRes.totalAmount, 150);

  const clearRes = parseVoiceLocally("clear Ramesh udhaar", products, customers);
  assert.equal(clearRes.intent, "udhaar_repayment");
  assert.equal(clearRes.totalAmount, 350);
});

test("parses navigation, balance queries, and stock restock", () => {
  assert.equal(parseVoiceLocally("stock dikhao", products, customers).intent, "navigate_stock");
  assert.equal(parseVoiceLocally("orders kholo", products, customers).intent, "navigate_orders");
  assert.equal(parseVoiceLocally("aaj ki sale kitni hai", products, customers).intent, "query_sales");

  const udhaarQ = parseVoiceLocally("Ramesh ka udhaar kitna hai", products, customers);
  assert.equal(udhaarQ.intent, "query_udhaar");
  assert.equal(udhaarQ.customerName, "Ramesh");

  const restock = parseVoiceLocally("10 kg atta stock mein add karo", products, customers);
  assert.equal(restock.intent, "stock_addition");
  assert.equal(restock.items[0].name, "Atta");
  assert.equal(restock.items[0].qty, 10);
});
