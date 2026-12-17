import ICAL from "ical.js";
import { dateKey, type Range } from "./stays";

export function readCalendar(source: string): Range[] {
  const calendar = new ICAL.Component(ICAL.parse(source));
  if (calendar.name !== "vcalendar") throw Error("Choose an iCal calendar");
  const blocks: Range[] = [];
  for (const event of calendar.getAllSubcomponents("vevent")) {
    if (
      event.getFirstPropertyValue("status") === "CANCELLED" ||
      event.getFirstPropertyValue("transp") === "TRANSPARENT"
    )
      continue;
    if (
      event.hasProperty("rrule") ||
      event.hasProperty("rdate") ||
      event.hasProperty("recurrence-id")
    )
      throw Error("Use a calendar with individual reservations");
    const e = new ICAL.Event(event);
    const day = (t: ICAL.Time) => {
      if (t.isDate || t.zone.tzid === "floating")
        return t.toString().slice(0, 10);
      if (t.zone.tzid === "UTC") return dateKey(t.toJSDate());
      if (t.zone.tzid === "Africa/Nairobi") return t.toString().slice(0, 10);
      throw Error("Use Nairobi time or UTC");
    };
    const start = day(e.startDate),
      end = day(e.endDate);
    if (start >= end) throw Error("Each reservation needs at least one night");
    blocks.push([start, end]);
  }
  return blocks;
}
