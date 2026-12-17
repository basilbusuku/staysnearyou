import { useEffect, useState } from "react";
import { WhatsApp } from "../whatsapp";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfig } from "@/lib/supabase/config";
import type { Listing } from "@/lib/listings";

type Connection = {
  phone: string;
  challenge: string | null;
  expires_at: string;
  verified_at: string | null;
};
export function Connections({ items }: { items: Listing[] }) {
  const [business, set] = useState("");
  const [rows, update] = useState<Connection[]>([]);
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    fetch(supabaseConfig().url + "/functions/v1/notify-host?setup=1")
      .then((r) => r.json())
      .then((d) => {
        if (active && d.business) set(d.business);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!business) return;
    let active = true;
    async function load() {
      const { data, error } = await createClient()
        .from("host_whatsapp")
        .select("*");
      if (active && !error)
        update(
          data.filter(
            (row) => row.verified_at || Date.parse(row.expires_at) > Date.now(),
          ),
        );
    }
    void load();
    window.addEventListener("focus", load);
    const interval = window.setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, [business]);
  const phones = [
    ...new Set([...items.map((l) => l.phone), ...rows.map((r) => r.phone)]),
  ].filter((p) => /^254[17]\d{8}$/.test(p));
  if (!business || !phones.length) return null;
  async function connect(phone: string, remove: boolean) {
    wait(true);
    warn("");
    try {
      const table = createClient().from("host_whatsapp");
      const { error } = await table.delete().eq("phone", phone);
      if (error) throw error;
      update((prev) => prev.filter((r) => r.phone !== phone));
      if (!remove) {
        const { data, error } = await table.insert({ phone }).select().single();
        if (error) throw error;
        update((prev) => [...prev, data]);
      }
    } catch {
      warn("Couldn’t update your number. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ownerInbox">
      <h3 className="row">
        <WhatsApp />
        WhatsApp alerts
      </h3>
      <p>
        Connect your listing number to receive guest enquiries and calendar
        reminders. Reply STOP to unsubscribe.
      </p>
      {phones.map((phone) => {
        const row = rows.find((r) => r.phone === phone);
        return (
          <div key={phone} className="line connection">
            <span>
              +{phone}
              {row?.verified_at && " · Connected"}
            </span>
            {row?.challenge ? (
              <a
                className="outline"
                href={
                  "https://wa.me/" +
                  business +
                  "?text=" +
                  encodeURIComponent("CONNECT " + row.challenge)
                }
                target="_blank"
                rel="noreferrer"
              >
                <WhatsApp />
                Send verification
              </a>
            ) : (
              <button
                className="outline"
                disabled={busy}
                onClick={() => connect(phone, !!row?.verified_at)}
              >
                {row?.verified_at ? "Disconnect" : "Connect"}
              </button>
            )}
          </div>
        );
      })}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
