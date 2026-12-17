import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import { stays } from "../src/lib/stays";
import {
  defaults,
  refine,
  nights,
  filterCount,
  invalidBudget,
} from "../src/lib/discovery";

test("filter price, room count, type and amenities together without changing the input", () => {
  const items = stays.slice(0, 8);
  const f = {
    ...defaults,
    min: "4500",
    max: "6000",
    rooms: 2,
    kind: "Apartment",
    amenities: ["Wi-Fi", "Kitchen"],
  };
  deepEqual(
    refine(items, false, f, "high").map((s) => s.rate),
    [5600, 4900, 4500],
  );
  equal(filterCount(f), 5);
  equal(items[0].rate, 4500);
  equal(refine(items, true, f).length, 0);
  equal(invalidBudget({ ...f, min: "6001" }), true);
});
test("monthly prices drive monthly sorting and unlisted amenities stay excluded", () => {
  const items = [
    { ...stays[0], monthly: 90000, amenities: [] },
    { ...stays[1], monthly: 65000, amenities: ["Pool"] },
  ];
  deepEqual(
    refine(items, true, defaults, "low").map((s) => s.id),
    [1, 0],
  );
  deepEqual(
    refine(items, true, { ...defaults, amenities: ["Pool"] }).map((s) => s.id),
    [1],
  );
  equal(refine(items, false, { ...defaults, amenities: ["Wi-Fi"] }).length, 0);
});
test("nights count excludes checkout across months and years", () => {
  equal(nights(["2026-12-31", "2027-01-03"]), 3);
  equal(nights(["2028-02-28", "2028-03-01"]), 2);
  equal(nights(["2026-12-31", ""]), 0);
});
