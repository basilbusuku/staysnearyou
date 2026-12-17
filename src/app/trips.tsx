import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Navigation, CalendarDays, Users, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Art } from "./art";

const Locator = dynamic(() => import("./locator"), { ssr: false });
type Trip = {
  id: string;
  listing: number;
  city: string;
  name: string;
  arrival: string;
  departure: string;
  guests: number;
  status: string;
  pin: [number, number] | null;
};
const day = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function Trips({ explore }: { explore: () => void }) {
  const [rows, set] = useState<Trip[]>();
  const [failed, fail] = useState(false);
  const [key, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      const { data, error } = await createClient().rpc("guest_trips");
      if (!active) return;
      fail(!!error);
      set(error ? undefined : data);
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
        <button className="outline" onClick={() => retry(key + 1)}>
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
  return (
    <div className="tripList">
      {rows.map((t) => (
        <article key={t.id}>
          <div className="line">
            <a href={"#stay/" + t.listing}>
              {t.name}
              <ChevronRight size={16} />
            </a>
            <strong data-status={t.status}>{t.status}</strong>
          </div>
          <small>{t.city}</small>
          <div className="row">
            <CalendarDays size={16} />
            {day(t.arrival)} to {day(t.departure)} <Users size={16} />
            {t.guests}
          </div>
          {t.pin && (
            <>
              <Locator items={[]} pin={t.pin} long={false} />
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
            </>
          )}
        </article>
      ))}
    </div>
  );
}
