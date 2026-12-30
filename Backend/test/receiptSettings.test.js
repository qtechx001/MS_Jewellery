const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_RECEIPT_SETTINGS,
  normalizeSettings
} = require('../src/controllers/receiptSettingsController');
const { mergeReceiptSettings } = require('../src/modules/receiptSettingsModule');

test('normalizes receipt settings and fills omitted values with defaults', () => {
  const result = normalizeSettings({ shopName: '  My Shop  ' });
  assert.equal(result.error, undefined);
  assert.equal(result.settings.shopName, 'My Shop');
  assert.equal(result.settings.logoUrl, DEFAULT_RECEIPT_SETTINGS.logoUrl);
  assert.equal(result.settings.footerMessage, DEFAULT_RECEIPT_SETTINGS.footerMessage);
  assert.equal(
    result.settings.address,
    'No. 84/A, Dharmaraja Koil Street, Tirupattur District, Tamil Nadu – 635601'
  );
  assert.equal(result.settings.phone, '+91 88707 00108');
  assert.equal(result.settings.email, 'msjewellery5786@gmail.com');
});

test('replaces known legacy receipt contact details while preserving custom settings', () => {
  const result = mergeReceiptSettings({
    address: 'No.58 Vaitheeshwaran Nagar, Tirupattur - 635653',
    phone: '+91 96591 33504',
    email: 'shop@example.com'
  });

  assert.equal(result.address, DEFAULT_RECEIPT_SETTINGS.address);
  assert.equal(result.phone, DEFAULT_RECEIPT_SETTINGS.phone);
  assert.equal(result.email, 'shop@example.com');
});

test('fills a blank saved receipt email with the shop email', () => {
  const result = mergeReceiptSettings({ email: ' ' });
  assert.equal(result.email, 'msjewellery5786@gmail.com');
});

test('replaces the previous shop email in saved receipt settings', () => {
  const result = mergeReceiptSettings({ email: ' SOMUMGI@gmail.com ' });
  assert.equal(result.email, 'msjewellery5786@gmail.com');
});

test('accepts supported receipt logo paths, URLs, and embedded images', () => {
  for (const logoUrl of [
    '/uploads/shop-logo.webp',
    'https://example.com/shop-logo.png',
    `data:image/png;base64,${Buffer.from('logo').toString('base64')}`
  ]) {
    assert.equal(normalizeSettings({ shopName: 'Shop', logoUrl }).error, undefined);
  }
});

test('rejects invalid receipt fields, empty shop names, and unsupported logo URLs', () => {
  assert.match(normalizeSettings([]).error, /invalid/i);
  assert.match(normalizeSettings({ shopName: ' ' }).error, /required/i);
  assert.match(normalizeSettings({ shopName: 'Shop', phone: 123 }).error, /invalid/i);
  assert.match(normalizeSettings({ shopName: 'Shop', logoUrl: 'javascript:alert(1)' }).error, /logo/i);
  assert.match(normalizeSettings({ shopName: 'Shop', footerMessage: 'x'.repeat(1001) }).error, /invalid/i);
});
