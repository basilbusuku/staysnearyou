import { useEffect, useState, useCallback } from "react";
import { RefreshCw, Mail, CalendarCheck, Inbox as Icon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WhatsApp } from "../whatsapp";
import { Art } from "../art";
import { Listing } from "@/lib/listings";

type Request = {
  id: string;
  listing_id: number;
  guest_name: string;
  phone: string;
  email: string | null;
  arrival: string;
  departure: string;
  status: "pending" | "confirmed" | "declined" | "cancelled";
  message: string;
};

export function Inbox({ items }: { items: Listing[] }) {
  const [requests, set] = useState<Request[]>([]);
  const [expanded, show] = useState(false);
  const [busy, wait] = useState("");
  const [error, tell] = useState("");
  const [done, mark] = useState<number[]>([]);
  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("enquiries")
      .select(
        "id,listing_id,guest_name,phone,email,arrival,departure,status,message",
      )
      .order("created_at", { ascending: false });
    if (error) tell("Couldn’t load enquiries.");
    else set(data);
  }, []);
  useEffect(() => {
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);
  async function act(r: Request, status: Request["status"] | "sync") {
    tell("");
    wait(r.id);
    try {
      const db = createClient();
      if (status === "sync") {
        const { data, error } = await db.functions.invoke("sync-calendar", {
          body: { id: r.listing_id },
        });
        if (error || !data?.ok)
          throw Error("Couldn’t refresh. Check the calendar link.");
        mark((old) => [...old, r.listing_id]);
      } else {
        const { error } = await db
          .from("enquiries")
          .update({ status })
          .eq("id", r.id)
          .eq("status", r.status)
          .select("id")
          .single();
        if (error)
          throw Error(
            error.code === "23P01"
              ? "These dates are already booked."
              : error.code === "P0001"
                ? error.message
                : "Couldn’t update this request. Refresh and try again.",
          );
        mark((old) => old.filter((id) => id !== r.listing_id));
      }
      await load();
    } catch (e) {
      tell(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait("");
    }
  }
  const total = requests.filter((r) => r.status === "pending").length;
  return (
    <section className="ownerInbox">
      <div className="line">
        <button
          className="row"
          aria-expanded={expanded}
          onClick={() => show(!expanded)}
        >
          <Icon size={20} />
          Booking enquiries <b>{total} new</b>
        </button>
        <button
          className="round"
          aria-label="Refresh enquiries"
          onClick={() => {
            tell("");
            void load();
          }}
        >
          <RefreshCw />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {expanded &&
        (!requests.length ? (
          <div className="empty">
            <Art type="console" />
            <h3>No enquiries yet</h3>
          </div>
        ) : (
          requests.map((r) => {
            const stay = items.find((item) => item.id === r.listing_id);
            return (
              <article key={r.id}>
                <div className="line">
                  <h3>{r.guest_name}</h3>
                  <strong>{r.status}</strong>
                </div>
                <p>{r.message}</p>
                <div className="row">
                  <a
                    href={"https://wa.me/" + r.phone}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <WhatsApp />+{r.phone}
                  </a>
                  {r.email && (
                    <a
                      href={
                        "mailto:" +
                        encodeURIComponent(r.email).replace("%40", "@")
                      }
                    >
                      <Mail size={17} />
                      {r.email}
                    </a>
                  )}
                </div>
                {r.status === "pending" && (
                  <div className="row">
                    <button
                      disabled={!!busy}
                      className="primary"
                      onClick={() => act(r, "confirmed")}
                    >
                      Confirm booking
                    </button>
                    <button
                      className="outline"
                      disabled={!!busy}
                      onClick={() => act(r, "declined")}
                    >
                      Decline
                    </button>
                  </div>
                )}
                {r.status === "confirmed" && (
                  <>
                    <div className="reminder">
                      <strong>
                        <CalendarCheck size={19} />
                        Update your external calendar
                      </strong>
                      <p>
                        Block {r.arrival} to {r.departure} for {stay?.name}.
                        These nights are already blocked on StaysNearYou.
                      </p>
                      {stay?.feed && (
                        <button
                          className="outline"
                          disabled={!!busy}
                          onClick={() => act(r, "sync")}
                        >
                          <RefreshCw />
                          {done.includes(r.listing_id)
                            ? "Calendar refreshed"
                            : "Sync now"}
                        </button>
                      )}
                    </div>
                    <button
                      className="link"
                      disabled={!!busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Cancel this booking? Remove the matching dates from your external calendar too.",
                          )
                        )
                          void act(r, "cancelled");
                      }}
                    >
                      Cancel booking
                    </button>
                  </>
                )}
              </article>
            );
          })
        ))}
    </section>
  );
}
