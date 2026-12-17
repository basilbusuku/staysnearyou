import { test } from "node:test";
import { readFileSync } from "node:fs";
import { match, doesNotMatch, equal } from "node:assert/strict";
import { ownerEmail } from "../supabase/functions/notify-host/email";

const stay = {
  listings: { name: "A & B", host: "Host" },
  arrival: "2027-02-01", departure: "2027-02-04", guests: 1,
  guest_name: "<img src=x>", email: "a&b@example.invalid", phone: "254700000001",
};
test("auth templates carry one Supabase link and no external assets", () => {
  for (const name of ["confirmation", "recovery"]) {
    const html = readFileSync("supabase/templates/" + name + ".html", "utf8");
    equal(html.match(/href="{{ .ConfirmationURL }}"/g)?.length, 1);
    doesNotMatch(html, /https?:|src=|<script/);
  }
});
test("enquiry escapes contacts and links to the guest", () => {
  const html = ownerEmail(stay, false);
  match(html, /&lt;img src=x&gt;/);
  match(html, /A &amp; B/);
  match(html, /a&amp;b@example.invalid/);
  match(html, /https:\/\/wa.me\/254700000001/);
  doesNotMatch(html, /<img|1 guests|mylistings/);
});
test("reminder limits links to configured HTTPS and omits contact details", () => {
  const html = ownerEmail(stay, true, "https://app.example.org/");
  match(html, /https:\/\/app.example.org\/mylistings/);
  match(html, /1 Feb 2027 to 4 Feb 2027/);
  doesNotMatch(html, /wa.me|254700|example.invalid/);
  doesNotMatch(ownerEmail(stay, true, "javascript:alert(1)"), /href=/);
});
