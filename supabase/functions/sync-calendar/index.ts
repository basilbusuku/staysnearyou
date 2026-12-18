import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import ICAL from "npm:ical.js@2.2.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
};
const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: cors });
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const providers = new Set([
  "airbnb.com",
  "www.airbnb.com",
  "www.airbnb.co.uk",
  "www.airbnb.co.za",
  "ical.booking.com",
  "admin.booking.com",
  "www.vrbo.com",
  "www.homeaway.com",
  "calendar.google.com",
]);

class CalendarError extends Error {}
async function download(feed: string) {
  const url = new URL(feed);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !providers.has(url.hostname)
  )
    throw new CalendarError(
      "Use an HTTPS export link from a supported calendar provider.",
    );
  const response = await fetch(url.href, {
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "text/calendar" },
  });
  if (!response.ok || !response.body)
    throw new CalendarError(
      "Provider returned HTTP " +
        response.status +
        ". Check the direct export URL.",
    );
  const reader = response.body.getReader();
  let size = 0,
    raw = "";
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1000000) {
      await reader.cancel();
      throw new CalendarError("Calendar exceeds 1 MB.");
    }
    raw += decoder.decode(value, { stream: true });
  }
  return raw + decoder.decode();
}

function parseCalendar(raw: string) {
  if (!raw.trim().endsWith("END:VCALENDAR")) throw Error();
  const calendar = new ICAL.Component(ICAL.parse(raw));
  if (calendar.name !== "vcalendar") throw Error();
  const output: string[][] = [];
  const day = (t: ICAL.Time) => {
    if (t.isDate || ["floating", "Africa/Nairobi"].includes(t.zone.tzid))
      return t.toString().slice(0, 10);
    if (t.zone.tzid !== "UTC") throw Error();
    return t
      .toJSDate()
      .toLocaleDateString("sv-SE", { timeZone: "Africa/Nairobi" });
  };
  for (const item of calendar.getAllSubcomponents("vevent")) {
    if (
      item.getFirstPropertyValue("status") === "CANCELLED" ||
      item.getFirstPropertyValue("transp") === "TRANSPARENT"
    )
      continue;
    if (
      ["rrule", "recurrence-id", "rdate"].some((key) => item.hasProperty(key))
    )
      throw Error();
    for (const field of ["dtstart", "dtend"]) {
      const tz = item.getFirstProperty(field)?.getParameter("tzid");
      if (tz && tz !== "Africa/Nairobi" && tz !== "UTC") throw Error();
    }
    const event = new ICAL.Event(item);
    const a = day(event.startDate),
      b = day(event.endDate);
    if (
      !/^\d{4}-\d\d-\d\d$/.test(a) ||
      !/^\d{4}-\d\d-\d\d$/.test(b) ||
      a >= b ||
      output.length >= 4000
    )
      throw Error();
    output.push([a, b]);
  }
  return output;
}

type Job = { id: number; feed: string; updated_at: string };
async function refresh(job: Job) {
  let values;
  let stage =
    "Could not reach the calendar provider. Check the link and try again.";
  try {
    const raw = await download(job.feed);
    stage = "Use individual overnight events in Nairobi time or UTC.";
    const blocks = parseCalendar(raw);
    values = { blocks, synced_at: new Date().toISOString(), sync_error: null };
  } catch (error) {
    values = {
      sync_error: error instanceof CalendarError ? error.message : stage,
    };
  }
  const { data, error } = await db
    .from("listings")
    .update(values)
    .eq("id", job.id)
    .eq("updated_at", job.updated_at)
    .select("id")
    .maybeSingle();
  return !!data && !error && !values.sync_error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({}, 405);
  try {
    const token = req.headers.get("x-schedule-token");
    if (token) {
      const { data } = await db
        .from("calendar_scheduler")
        .select("token")
        .single();
      if (!data || data.token !== token) return reply({}, 403);
      const { data: rows, error } = await db
        .from("listings")
        .select("id,feed,updated_at")
        .neq("feed", "")
        .order("id");
      if (error) throw error;
      const jobs = [...rows];
      await Promise.all(
        Array.from({ length: 6 }, async () => {
          while (jobs.length) {
            const job = jobs.shift();
            if (job) await refresh(job);
          }
        }),
      );
      return reply({ processed: rows.length });
    }
    const bearer = req.headers
      .get("authorization")
      ?.match(/^Bearer (.+)$/i)?.[1];
    if (!bearer) return reply({}, 401);
    const {
      data: { user },
    } = await db.auth.getUser(bearer);
    if (!user) return reply({}, 401);
    const { id, calendar } = await req.json();
    if (!Number.isSafeInteger(id)) return reply({}, 400);
    // Read as the caller so owner suspension and listing RLS also govern imports.
    const caller = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: { headers: { Authorization: "Bearer " + bearer } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    const { data } = await caller
      .from("listings")
      .select("id,feed,updated_at")
      .eq("id", id)
      .eq("owner", user.id)
      .single();
    if (!data) return reply({}, 404);
    if (typeof calendar === "string") {
      if (data.feed || calendar.length > 1000000) return reply({}, 400);
      let blocks;
      try {
        blocks = parseCalendar(calendar);
      } catch {
        return reply({ ok: false });
      }
      const { error } = await db
        .from("listings")
        .update({
          blocks,
          synced_at: new Date().toISOString(),
          sync_error: null,
        })
        .eq("id", id)
        .eq("owner", user.id)
        .eq("updated_at", data.updated_at)
        .select("id")
        .single();
      return reply({ ok: !error });
    }
    if (!data.feed) return reply({}, 404);
    return reply({ ok: await refresh(data) });
  } catch {
    return reply({ error: "Unable to refresh calendars" }, 500);
  }
});
