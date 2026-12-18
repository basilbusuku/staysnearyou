import { dateKey } from "./stays";
import { nights } from "./discovery";

export type Trip = {
  id: string;
  listing: number;
  city: string;
  name: string;
  arrival: string;
  departure: string;
  guests: number;
  status: "pending" | "confirmed" | "cancelled" | "declined";
  pin: [number, number] | null;
};

export function groupTrips(rows: Trip[], today = dateKey()) {
  const upcoming: Trip[] = [],
    requests: Trip[] = [],
    history: Trip[] = [];
  for (const trip of rows) {
    if (trip.status === "confirmed" && trip.departure >= today)
      upcoming.push(trip);
    else if (trip.status === "pending" && trip.arrival >= today)
      requests.push(trip);
    else history.push(trip);
  }
  const byArrival = (a: Trip, b: Trip) => a.arrival.localeCompare(b.arrival);
  return [
    { title: "Your stays", items: upcoming.sort(byArrival) },
    { title: "Awaiting confirmation", items: requests.sort(byArrival) },
    { title: "History", items: history.sort((a, b) => byArrival(b, a)) },
  ].filter((group) => group.items.length);
}

export function tripLabel(trip: Trip, today = dateKey()) {
  if (trip.status === "pending")
    return trip.arrival < today ? "Expired" : "Pending";
  if (trip.status !== "confirmed") return trip.status;
  if (trip.departure < today) return "Completed";
  if (trip.departure === today) return "Check-out today";
  if (trip.arrival === today) return "Check-in today";
  if (trip.arrival < today) return "In progress";
  const days = nights([today, trip.arrival]);
  return days === 1 ? "Check-in tomorrow" : "Confirmed";
}

export async function tripCalendar(trip: Trip, now = new Date()) {
  if (trip.status !== "confirmed" || trip.departure < dateKey(now))
    throw new Error("This stay is no longer active.");
  const { default: ICAL } = await import("ical.js");
  const calendar = new ICAL.Component("vcalendar");
  calendar.addPropertyWithValue("version", "2.0");
  calendar.addPropertyWithValue("prodid", "-//StaysNearYou//My Trips//EN");
  const event = new ICAL.Event();
  event.uid = trip.id + "@staysnearyou.com";
  event.summary = "Stay at " + trip.name.replace(/[\r\n]+/g, " ");
  event.location = trip.city.replace(/[\r\n]+/g, " ");
  event.startDate = ICAL.Time.fromDateString(trip.arrival);
  event.endDate = ICAL.Time.fromDateString(trip.departure);
  event.component.addPropertyWithValue(
    "dtstamp",
    ICAL.Time.fromJSDate(now, true),
  );
  calendar.addSubcomponent(event.component);
  return calendar.toString() + "\r\n";
}
