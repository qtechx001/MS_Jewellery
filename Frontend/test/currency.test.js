import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAmount,
  formatCompactCurrency,
  formatCurrency,
  formatCurrencyInTamilWords,
  formatCurrencyInWords,
  roundCurrency
} from "../src/utils/currency.js";

test("formats INR currency values with two decimal places", () => {
  assert.equal(formatCurrency(35), "₹35.00");
  assert.equal(formatCurrency(1234.5), "₹1,235.00");
  assert.equal(formatCurrency(1234.49), "₹1,234.00");
  assert.equal(formatCurrency(1234.56), "₹1,235.00");
  assert.equal(formatCurrency(25999.26), "₹25,999.00");
  assert.equal(formatCurrency(279720.688), "₹2,79,721.00");
  assert.equal(formatCurrency(93248), "₹93,248.00");
  assert.equal(formatCurrency(1234567), "₹12,34,567.00");
  assert.equal(formatCurrency(0), "₹0.00");
});

test("formats plain amounts with exactly two decimal places", () => {
  assert.equal(formatAmount(35), "35.00");
  assert.equal(formatAmount(1234.5), "1,234.50");
});

test("formats dashboard currency compactly without decimal digits", () => {
  assert.equal(formatCompactCurrency(1000), "₹1K");
  assert.equal(formatCompactCurrency(1234), "₹1K");
  assert.equal(formatCompactCurrency(3948490), "₹39L");
});

test("rounds positive and negative money symmetrically to whole rupees", () => {
  assert.equal(roundCurrency(12.5), 13);
  assert.equal(roundCurrency(-12.5), -13);
  assert.equal(roundCurrency(279720.688), 279721);
});

test("shows a placeholder for missing or invalid amounts", () => {
  assert.equal(formatCurrency(null), "—");
  assert.equal(formatCurrency("invalid"), "—");
  assert.equal(formatAmount(undefined), "—");
  assert.equal(formatCompactCurrency(null), "—");
});

test("formats INR amounts in Indian number words", () => {
  assert.equal(formatCurrencyInWords(200000), "Two Lakh Rupees Only");
  assert.equal(formatCurrencyInWords(12345678), "One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Rupees Only");
  assert.equal(formatCurrencyInWords(12.5), "Twelve Rupees and Fifty Paise Only");
  assert.equal(formatCurrencyInWords(1), "One Rupee Only");
  assert.equal(formatCurrencyInWords(null), "—");
});

test("formats INR amounts in Tamil number words", () => {
  assert.equal(formatCurrencyInTamilWords(200000), "இரண்டு லட்சம் ரூபாய் மட்டும்");
  assert.equal(formatCurrencyInTamilWords(12.5), "பன்னிரண்டு ரூபாய் மற்றும் ஐம்பது காசு மட்டும்");
  assert.equal(formatCurrencyInTamilWords(null), "—");
});
