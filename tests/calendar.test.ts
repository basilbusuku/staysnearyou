import { test } from "node:test";
import { deepEqual, equal, throws } from "node:assert/strict";
import { readCalendar } from "../src/lib/calendar";
import { overlaps } from "../src/lib/stays";

const source = (event: string) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:preview",
    event,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
const nights = "DTSTART;VALUE=DATE:20270102\r\nDTEND;VALUE=DATE:20270105";
test("blocks occupied nights while allowing back-to-back stays", () => {
  const blocks = readCalendar(source(nights));
  deepEqual(blocks, [["2027-01-02", "2027-01-05"]]);
  equal(overlaps(blocks, "2027-01-01", "2027-01-02"), false);
  equal(overlaps(blocks, "2027-01-05", "2027-01-06"), false);
  equal(overlaps(blocks, "2027-01-04", "2027-01-06"), true);
  equal(overlaps(blocks, "2027-01-01", "2027-01-07"), true);
});
test("skips cancelled and transparent entries", () => {
  for (const field of ["STATUS:CANCELLED", "TRANSP:TRANSPARENT"])
    deepEqual(readCalendar(source(nights + "\r\n" + field)), []);
});
test("rejects recurrence instead of silently undercounting", () => {
  throws(() => readCalendar(source(nights + "\r\nRRULE:FREQ=WEEKLY")));
});
test("normalizes UTC to Kenyan calendar dates", () => {
  deepEqual(
    readCalendar(source("DTSTART:20270102T220000Z\r\nDTEND:20270104T070000Z")),
    [["2027-01-03", "2027-01-04"]],
  );
});
