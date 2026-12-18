import { test } from "node:test";
import { deepEqual, equal, rejects, doesNotMatch } from "node:assert/strict";
import {
  groupTrips,
  tripCalendar,
  tripLabel,
  type Trip,
} from "../src/lib/trips";
import { readCalendar } from "../src/lib/calendar";
import { dateKey } from "../src/lib/stays";

const trip: Trip = {
  id: "test-id",
  listing: 1,
  name: "Kilimani, Loft",
  city: "Nairobi",
  arrival: "2027-01-01",
  departure: "2027-01-04",
  guests: 2,
  status: "confirmed",
  pin: [-1.29987, 36.71234],
};
const now = new Date("2026-12-31T21:00:00Z");

test("trips follow Nairobi midnight and include the checkout day", () => {
  equal(tripLabel(trip, dateKey(now)), "Check-in today");
  equal(tripLabel(trip, "2026-12-31"), "Check-in tomorrow");
  equal(tripLabel(trip, "2027-01-02"), "In progress");
  equal(tripLabel(trip, "2027-01-04"), "Check-out today");
  equal(tripLabel(trip, "2027-01-05"), "Completed");
});

test("nearest stay comes first, requests are separate and closed stays go to history", () => {
  const rows: Trip[] = [
    { ...trip, id: "later", arrival: "2027-01-10", departure: "2027-01-12" },
    { ...trip, id: "pending", status: "pending" },
    { ...trip, id: "declined", status: "declined" },
    { ...trip, id: "cancelled", status: "cancelled" },
    trip,
  ];
  deepEqual(
    groupTrips(rows, "2027-01-01").map((g) => g.items.map((t) => t.id)),
    [["test-id", "later"], ["pending"], ["declined", "cancelled"]],
  );
  equal(tripLabel(rows[1], "2027-01-02"), "Expired");
  equal(groupTrips(rows, "2027-01-13")[0].title, "History");
});

test("calendar export preserves nights, escapes listing text and omits the exact pin", async () => {
  const file = await tripCalendar(
    { ...trip, name: "Hôtel\r\nBEGIN:VEVENT" },
    now,
  );
  deepEqual(readCalendar(file), [[trip.arrival, trip.departure]]);
  doesNotMatch(file, /-1\.29987|36\.71234|GEO:/);
  equal(file.split("\r\nBEGIN:VEVENT\r\n").length, 2);
  for (const status of ["cancelled", "declined", "pending"] as const)
    await rejects(tripCalendar({ ...trip, status }, now));
  await rejects(tripCalendar(trip, new Date("2027-01-05T12:00:00Z")));
});
