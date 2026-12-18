import { useState, useRef, FormEvent } from "react";
import { AuthForm } from "./auth";
import type { User } from "@supabase/supabase-js";
import { ArrowRight, CalendarDays, Check, Users } from "lucide-react";
import { WhatsApp } from "./whatsapp";
import { createClient } from "@/lib/supabase/client";
import { type Stay, type Range, pretty } from "@/lib/stays";
import { contactNumber } from "@/lib/contact";

type Props = {
  stay: Stay;
  dates: Range;
  guests: number;
  long: boolean;
  valid: boolean;
  user: User | null | undefined;
  preview: () => void;
  close: () => void;
};

export default function Enquiry({
  stay,
  dates,
  guests,
  long,
  valid,
  user,
  preview,
  close,
}: Props) {
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  const [sent, setSent] = useState(false);
  const [login, sign] = useState(false);
  const id = useRef("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !valid) return;
    const fields = new FormData(e.currentTarget);
    const name = String(fields.get("name")).trim();
    const phone = contactNumber(String(fields.get("phone")));
    const email = String(fields.get("email")).trim();
    if (!name) return tell("Enter your name.");
    if (!phone)
      return tell("Enter a Kenyan number or include your country code.");
    if (!stay.phone) {
      preview();
      return;
    }
    wait(true);
    tell("");
    id.current ||= crypto.randomUUID();
    try {
      const { error } = await createClient().rpc("submit_enquiry", {
        request_id: id.current,
        property_id: stay.id,
        contact_name: name,
        whatsapp: phone,
        contact_email: email || null,
        check_in: dates[0],
        check_out: dates[1],
        party: guests,
        monthly: long,
      });
      if (error) {
        tell(
          error.code === "P0001"
            ? error.message
            : "Couldn’t send your enquiry. Check your details and try again.",
        );
        return;
      }
      setSent(true);
    } catch {
      tell("Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  if (sent)
    return (
      <div className="sent">
        <span>
          <Check />
        </span>
        <h3>Enquiry sent</h3>
        <p>
          Your request is in {stay.host}’s inbox. Wait for the host to confirm.
        </p>
        <button className="primary full" onClick={close}>
          Done
        </button>
      </div>
    );
  return (
    <>
      {login && !user && (
        <>
          <AuthForm done={() => sign(false)} />
          <button className="outline full" onClick={() => sign(false)}>
            Continue as guest
          </button>
        </>
      )}
      <form hidden={login && !user} className="enquiryForm" onSubmit={send}>
        <div className="staySummary">
          <strong>{stay.name}</strong>
          <div className="row">
            <CalendarDays size={16} />
            {pretty(dates[0])} to {pretty(dates[1])}
            <Users size={16} />
            {guests} {guests === 1 ? "guest" : "guests"}
          </div>
        </div>
        {stay.phone && !user && (
          <button className="saveTrip" type="button" onClick={() => sign(true)}>
            Sign in to save this trip <ArrowRight size={16} />
          </button>
        )}
        <label>
          Your name
          <input
            autoComplete="name"
            required
            maxLength={80}
            name="name"
            placeholder="Full name"
          />
        </label>
        <label>
          <span className="phoneLabel">
            <WhatsApp />
            WhatsApp number
          </span>
          <input
            type="tel"
            autoComplete="tel"
            name="phone"
            required
            maxLength={24}
            placeholder="+254 712 345 678"
          />
        </label>
        <label>
          Email <small>(optional)</small>
          <input
            autoComplete="email"
            type="email"
            key={user?.id}
            defaultValue={user?.email ?? ""}
            name="email"
            maxLength={254}
            placeholder="you@example.com"
          />
        </label>
        <small>
          {stay.phone
            ? "Next sends your enquiry and contact details to " +
              stay.host +
              ". No payment is taken."
            : "Sample stay. Your contact details won’t be sent or saved."}
        </small>
        {stay.stale && (
          <p>Calendar out of date. Confirm dates with the host.</p>
        )}
        {(!valid || error) && (
          <p role="alert">{!valid ? "Check your dates and guests." : error}</p>
        )}
        <button
          type="submit"
          disabled={busy || !valid}
          className="primary full"
        >
          {busy ? "Sending…" : "Next"}
          <ArrowRight />
        </button>
      </form>
    </>
  );
}
