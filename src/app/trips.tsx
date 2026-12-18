import { memo, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Navigation,
  CalendarDays,
  Users,
  ChevronRight,
  CalendarPlus,
} from "lucide-react";
import { groupTrips, tripCalendar, tripLabel, type Trip } from "@/lib/trips";
import { dateKey } from "@/lib/stays";
import { nights } from "@/lib/discovery";
import { createClient } from "@/lib/supabase/client";
import { Art } from "./art";

const Locator = dynamic(() => import("./locator"), { ssr: false });
const ArrivalMap = memo(function ArrivalMap({
  lat,
  lng,
}: {
  lat: number;
  lng: number;
}) {
  return <Locator items={[]} pin={[lat, lng]} long={false} />;
});
function CalendarButton({ trip }: { trip: Trip }) {
  const [state, set] = useState("idle");
  async function download() {
    set("working");
    try {
      const file = new Blob([await tripCalendar(trip)], {
        type: "text/calendar;charset=utf-8",
      });
      const link = document.createElement("a");
      const url = URL.createObjectURL(file);
      link.href = url;
      link.download = "stay-" + trip.arrival + ".ics";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      set("done");
    } catch {
      set("failed");
    }
  }
  return (
    <div>
      <button
        className="outline full"
        onClick={download}
        disabled={state === "working"}
      >
        <CalendarPlus size={18} /> Add to calendar
      </button>
      {state === "done" && (
        <small role="status">
          Open the .ics file to save your dates. Changes won’t sync
          automatically.
        </small>
      )}
      {state === "failed" && (
        <small role="alert">
          Couldn’t create the calendar file. Try again.
        </small>
      )}
    </div>
  );
}
const day = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  });
export function Trips({ explore }: { explore: () => void }) {
  const [rows, set] = useState<Trip[]>();
  const [failed, fail] = useState(false);
  const [key, retry] = useState(0);
  useEffect(() => {
    let active = true;
    let running = false;
    async function refresh() {
      if (running) return;
      running = true;
      try {
        const { data, error } = await createClient().rpc("guest_trips");
        if (error) throw error;
        if (active) {
          fail(false);
          set(data);
        }
      } catch {
        if (active) fail(true);
      } finally {
        running = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [key]);
  if (failed)
    return (
      <div className="empty">
        <Art type="trips" />
        <h2>Couldn’t load your trips</h2>
        <button
          className="outline"
          onClick={() => {
            fail(false);
            set(undefined);
            retry(key + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  if (!rows) return <p role="status">Loading trips…</p>;
  if (!rows.length)
    return (
      <div className="empty">
        <Art type="trips" />
        <h2>Where to next?</h2>
        <button className="primary" onClick={explore}>
          Explore stays
        </button>
      </div>
    );
  const today = dateKey();
  return (
    <div className="tripList">
      {groupTrips(rows, today).map(({ title, items }) => (
        <section key={title}>
          <h2>
            {title} <span>{items.length}</span>
          </h2>
          {items.map((t) => {
            const active = t.status === "confirmed" && t.departure >= today;
            const length = nights([t.arrival, t.departure]);
            return (
              <article key={t.id}>
                <div className="line">
                  <a href={"#stay/" + t.listing}>
                    {t.name}
                    <ChevronRight size={16} />
                  </a>
                  <strong
                    data-status={
                      active
                        ? "confirmed"
                        : t.status === "pending" && t.arrival >= today
                          ? "pending"
                          : "past"
                    }
                  >
                    {tripLabel(t, today)}
                  </strong>
                </div>
                <small>
                  {t.city} · {length} {length === 1 ? "night" : "nights"}
                </small>
                <div className="row">
                  <CalendarDays size={16} />
                  {day(t.arrival)} to {day(t.departure)}
                  <span>
                    <Users size={16} /> {t.guests}{" "}
                    {t.guests === 1 ? "guest" : "guests"}
                  </span>
                </div>
                {active && t.pin && (
                  <ArrivalMap lat={t.pin[0]} lng={t.pin[1]} />
                )}
                {active && (
                  <div className="tripActions">
                    {t.pin && (
                      <a
                        className="primary full"
                        href={
                          "https://www.google.com/maps/dir/?api=1&destination=" +
                          t.pin.join(",") +
                          "&travelmode=driving"
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Navigation />
                        Get directions
                      </a>
                    )}
                    <CalendarButton trip={t} />
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
