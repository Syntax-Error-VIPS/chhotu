import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrDataUrl } from '../src/utils/qrHelper.js';
import { parseBillItems } from '../src/utils/exportBill.js';

test('generates real scannable offline QR data URI for UPI links', async () => {
  const upi = 'upi://pay?pa=sharma@upi&pn=SharmaStore&am=105&cu=INR&tn=INV-26-27-0001';
  const dataUrl = await generateQrDataUrl(upi, 150);
  assert.ok(dataUrl.startsWith('data:image/png;base64,'), 'QR must encode to offline PNG data URL');
  assert.ok(dataUrl.length > 200, 'QR image data URL should be non-trivial');
});

test('parseBillItems parses both JSON string and array payloads safely', () => {
  const parsedStr = parseBillItems('[{"name":"Sugar","qty":2,"price":100}]');
  assert.equal(parsedStr.length, 1);
  assert.equal(parsedStr[0].name, 'Sugar');

  const parsedArr = parseBillItems([{ name: 'Atta', qty: 5, price: 240 }]);
  assert.equal(parsedArr.length, 1);
  assert.equal(parsedArr[0].qty, 5);
});
