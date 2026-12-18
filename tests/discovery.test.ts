import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import { stays } from "../src/lib/stays";
import {
  defaults,
  refine,
  nights,
  filterCount,
  invalidBudget,
  matchesPlace,
  suggestions,
  inArea,
  remember,
} from "../src/lib/discovery";

test("suggestions rank towns and distinguish matching neighbourhoods", () => {
  const rows = [stays[0], { ...stays[0], city: "Nakuru" }, stays[1]];
  equal(suggestions(rows, "nai")[0].label, "Nairobi");
  equal(suggestions(rows, "nai")[0].count, 2);
  equal(suggestions(rows, "KILI").length, 2);
  const selected = suggestions(rows, "nai  kil")[0].label;
  deepEqual(
    rows.filter((s) => matchesPlace(s, selected)),
    [stays[0]],
  );
  equal(matchesPlace(stays[0], "náirobi, KiLi"), true);
  equal(matchesPlace(stays[0], "Kilimani nakuru"), false);
  deepEqual(suggestions([], "nairobi"), []);
});

test("map edges are inclusive and preserve filtered prices and capacity", () => {
  const region = [-2, 36, -1, 37] as const;
  equal(inArea([-1, 36], [...region]), true);
  equal(inArea([-2, 37], [...region]), true);
  const eligible = refine(
    stays.filter((s) => s.guests >= 2),
    false,
    { ...defaults, max: "7000" },
  );
  const visible = eligible.filter((s) => inArea(s.position, [...region]));
  equal(visible.length > 0, true);
  equal(
    visible.every(
      (s) => s.city === "Nairobi" && s.guests >= 2 && s.rate <= 7000,
    ),
    true,
  );
  equal(inArea([-4, 39], [...region]), false);
});

test("recent history keeps the last twelve unique listings in visit order", () => {
  const ids = Array.from({ length: 16 }, (_, i) => i).reduce<number[]>(
    remember,
    [],
  );
  deepEqual(remember(ids, 6), [6, 15, 14, 13, 12, 11, 10, 9, 8, 7, 5, 4]);
  equal(ids[0], 15);
});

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
