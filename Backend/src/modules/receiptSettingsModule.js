const { pool } = require('../config/db');

const DEFAULT_RECEIPT_SETTINGS = {
  shopName: 'MS Jewellery',
  logoUrl: '/images/MS_Jewel.png',
  address: 'No. 84/A, Dharmaraja Koil Street, Tirupattur District, Tamil Nadu – 635601',
  gstNumber: '',
  phone: '+91 88707 00108',
  email: 'msjewellery5786@gmail.com',
  footerMessage: 'Thank you for choosing us. We value your trust and look forward to serving you again.'
};
const LEGACY_RECEIPT_ADDRESSES = new Set([
  'Tirupattur – Singarapet Road, Tirupattur, Tirupathur, Tirupattur, Tamil Nadu, 635600, India',
  'No.58 Vaitheeshwaran Nagar, Tirupattur - 635653'
]);
const LEGACY_RECEIPT_PHONE_NUMBERS = new Set([
  '9659133504',
  '9876543210',
  '919659133504',
  '919876543210'
]);
const LEGACY_RECEIPT_EMAILS = new Set(['somumgi@gmail.com']);

function mergeReceiptSettings(savedSettings = {}) {
  const settings = { ...DEFAULT_RECEIPT_SETTINGS, ...savedSettings };
  if (LEGACY_RECEIPT_ADDRESSES.has(settings.address)) {
    settings.address = DEFAULT_RECEIPT_SETTINGS.address;
  }

  const phoneDigits = typeof settings.phone === 'string'
    ? settings.phone.replace(/\D/g, '')
    : null;
  if (phoneDigits === '' || LEGACY_RECEIPT_PHONE_NUMBERS.has(phoneDigits)) {
    settings.phone = DEFAULT_RECEIPT_SETTINGS.phone;
  }
  if (typeof settings.email !== 'string' || !settings.email.trim()) {
    settings.email = DEFAULT_RECEIPT_SETTINGS.email;
  } else if (LEGACY_RECEIPT_EMAILS.has(settings.email.trim().toLowerCase())) {
    settings.email = DEFAULT_RECEIPT_SETTINGS.email;
  }

  return settings;
}

async function initializeReceiptSettingsModule() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipt_settings (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      settings_json LONGTEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
}

async function getReceiptSettings() {
  const [rows] = await pool.execute('SELECT settings_json FROM receipt_settings WHERE id = 1');
  if (!rows[0]) return mergeReceiptSettings();
  return mergeReceiptSettings(JSON.parse(rows[0].settings_json));
}

async function saveReceiptSettings(settings) {
  await pool.execute(
    `INSERT INTO receipt_settings (id, settings_json) VALUES (1, ?)
     ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)`,
    [JSON.stringify(settings)]
  );
  return settings;
}

module.exports = {
  DEFAULT_RECEIPT_SETTINGS,
  getReceiptSettings,
  initializeReceiptSettingsModule,
  mergeReceiptSettings,
  saveReceiptSettings
};
