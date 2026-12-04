import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrDataUrl } from '../src/utils/qrHelper.js';
import { parseBillItems } from '../src/utils/exportBill.js';
import { DEFAULT_USER } from '../src/data/mockData.js';

test('DEFAULT_USER stores salted PBKDF2 verifier with no plaintext password', async () => {
  assert.equal(DEFAULT_USER.password, undefined);
  assert.ok(DEFAULT_USER.passwordHash?.startsWith('pbkdf2_sha256$'));
  const [, saltHex, expectedHex] = DEFAULT_USER.passwordHash.split('$');
  const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode('password123'), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: new TextEncoder().encode(saltHex),
    iterations: 100000,
    hash: 'SHA-256'
  }, key, 256);
  const actualHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  assert.equal(actualHex, expectedHex);
});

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
