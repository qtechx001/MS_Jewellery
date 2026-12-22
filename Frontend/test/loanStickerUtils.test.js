import assert from "node:assert/strict";
import test from "node:test";
import {
  formatStickerWeight,
  formatStickerDate,
  getActiveStickerLoans,
  getStickerLayout,
  getUniqueStickerLoans,
  paginateStickerLoans
} from "../src/Admin/Loanmanagements/loanStickerUtils.js";

test("deduplicates loan records using their database ID", () => {
  const first = { id: 8, loan_number: "LN-008" };
  const duplicate = { id: "8", loan_number: "duplicate" };

  assert.deepEqual(getUniqueStickerLoans([first, duplicate, { id: 9 }]), [first, { id: 9 }]);
});

test("keeps only active loans with an outstanding balance for sticker printing", () => {
  const active = { id: 1, loan_status: "Active", principal_amount: "1000", outstanding_principal: "700" };
  const duplicate = { ...active, id: "1" };
  const loans = [
    active,
    duplicate,
    { id: 2, loan_status: "Completed", principal_amount: "1000", outstanding_principal: "1000" },
    { id: 3, loan_status: "Active", principal_amount: "1000", outstanding_principal: "0" },
    { id: 4, loan_status: "Active", principal_amount: "1000", outstanding_principal: "1000", release_status: "Released" },
    { id: 5, loan_status: "Pending", principal_amount: "1000", outstanding_principal: "1000" }
  ];

  assert.deepEqual(getActiveStickerLoans(loans), [active]);
});

test("calculates A4 sticker capacity and splits stickers into printable pages", () => {
  const layout = getStickerLayout(70, 45, "a4");
  assert.equal(layout.valid, true);
  assert.equal(layout.capacity, 12);
  assert.equal(paginateStickerLoans(Array.from({ length: 13 }, (_, id) => ({ id })), layout.capacity).length, 2);
  assert.equal(getStickerLayout(70, 20, "a4").capacity, 26);
});

test("uses one sticker per thermal page and rejects stickers that cannot fit A4", () => {
  assert.equal(getStickerLayout(70, 45, "thermal").capacity, 1);
  assert.equal(getStickerLayout(205, 45, "a4").valid, false);
  assert.deepEqual(paginateStickerLoans([{ id: 1 }], 0), []);
});

test("formats a stored ISO loan date without shifting its calendar day", () => {
  assert.equal(formatStickerDate("2026-12-03T00:00:00.000Z"), "3 Dec 2026");
});

test("formats net gold weight in grams for sticker details", () => {
  assert.equal(formatStickerWeight("10.25"), "10.250 g");
  assert.equal(formatStickerWeight(null), "—");
  assert.equal(formatStickerWeight("invalid"), "—");
});
