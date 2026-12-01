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

test("supports fuzzy speech typos and newly added dynamic catalog products", () => {
  const fuzzy = parseVoiceLocally("2 kg chaval", products, customers);
  assert.equal(fuzzy.items[0].name, "Basmati Rice");
  assert.equal(fuzzy.items[0].qty, 2);

  const extended = [...products, { id: 99, name: "Desi Ghee", hindi_name: "देसी घी", price: 600, unit: "kg", stock: 5 }];
  const dyn = parseVoiceLocally("1 kg desi ghee", extended, customers);
  assert.equal(dyn.items[0].name, "Desi Ghee");
  assert.equal(dyn.totalAmount, 600);
});

test("counters miscellaneous inputs and separates unavailable items cleanly", () => {
  const misc = parseVoiceLocally("what is your name", products, customers);
  assert.equal(misc.intent, "assistant_reply");
  assert.equal(misc.items.length, 0);
  assert.equal(misc.totalAmount, 0);

  const pasta = parseVoiceLocally("2 kg pasta", products, customers);
  assert.equal(pasta.intent, "unavailable");
  assert.equal(pasta.items.length, 0);
  assert.deepEqual(pasta.unavailableItems, ["Pasta"]);
  assert.equal(pasta.totalAmount, 0);

  const mixed = parseVoiceLocally("2 kg sugar aur 1 kg paneer aur 2 packet kurkure", products, customers);
  assert.equal(mixed.intent, "billing");
  assert.equal(mixed.items.length, 2);
  assert.equal(mixed.totalAmount, 140);
  assert.deepEqual(mixed.unavailableItems, ["Paneer"]);
});

test("hears spoken customer name and mobile number on billing voice commands", () => {
  const hiName = parseVoiceLocally("Priya ke liye 2 kg sugar aur 1 litre cooking oil", products, customers);
  assert.equal(hiName.intent, "billing");
  assert.equal(hiName.customerName, "Priya");
  assert.equal(hiName.items.length, 2);
  assert.equal(hiName.unavailableItems.length, 0);

  const enWithPhone = parseVoiceLocally("make bill for Ankit 9811223344 2 packet Maggi", products, customers);
  assert.equal(enWithPhone.intent, "billing");
  assert.equal(enWithPhone.customerName, "Ankit");
  assert.equal(enWithPhone.customerPhone, "9811223344");
  assert.deepEqual(enWithPhone.items, [{ name: "Maggi", qty: 2, unit: "packet", price: 28 }]);

  const knownCust = parseVoiceLocally("Sunita 2 kg atta", products, customers);
  assert.equal(knownCust.intent, "billing");
  assert.equal(knownCust.customerName, "Sunita");
  assert.equal(knownCust.customerPhone, "9123456789");
  assert.deepEqual(knownCust.items, [{ name: "Atta", qty: 2, unit: "kg", price: 96 }]);
});
