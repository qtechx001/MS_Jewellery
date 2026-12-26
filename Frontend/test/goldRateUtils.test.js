import test from "node:test";
import assert from "node:assert/strict";
import { getUpcomingActiveRateSet } from "../src/PrivateRouter/goldRateUtils.js";

test("selects the nearest future active rate set, not a draft or an earlier scheduled set", () => {
  const batches = [
    { id: "later", status: "Active", effective_from: "2026-12-26T12:00:00.000Z" },
    { id: "draft", status: "Draft", effective_from: "2026-12-26T10:30:00.000Z" },
    { id: "earlier", status: "Active", effective_from: "2026-12-26T10:45:00.000Z" },
    { id: "past", status: "Active", effective_from: "2026-12-26T09:00:00.000Z" }
  ];

  assert.equal(
    getUpcomingActiveRateSet(batches, new Date("2026-12-26T10:15:00.000Z")).id,
    "earlier"
  );
});

test("returns null when there is no future active rate set", () => {
  assert.equal(getUpcomingActiveRateSet([
    { status: "Draft", effective_from: "2026-12-26T12:00:00.000Z" }
  ], new Date("2026-12-26T10:15:00.000Z")), null);
});
