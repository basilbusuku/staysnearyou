import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import { createHmac } from "node:crypto";
import { validResendSignature, emailReceipt } from "../supabase/functions/notify-host/resend";

const raw = JSON.stringify({ type: "email.delivered", data: { email_id: "example" } });
const secret = "whsec_" + btoa("fixture");
const now = 1800000000000;
const mac = createHmac("sha256", "fixture").update("evt.1800000000." + raw).digest("base64");
const headers = new Headers({
  "svix-id": "evt",
  "svix-timestamp": "1800000000",
  "svix-signature": "v1,YWJj v1," + mac,
});

test("Resend verifies the exact event and accepts a rotating signing key", async () => {
  equal(await validResendSignature(headers, raw, secret, now), true);
  equal(await validResendSignature(headers, raw + " ", secret, now), false);
  equal(await validResendSignature(headers, raw, secret, now + 301000), false);
  equal(await validResendSignature(headers, raw, secret, now - 301000), false);
  equal(await validResendSignature(new Headers(), raw, secret, now), false);
  equal(await validResendSignature(headers, raw, "", now), false);
});

test("email receipts retain only the provider ID and delivery outcome", () => {
  for (const delivery of ["delivered", "bounced", "complained", "failed", "suppressed"]) {
    deepEqual(emailReceipt({ type: "email." + delivery, data: { email_id: "example" } }),
      { id: "example", delivery });
  }
  equal(emailReceipt({ type: "email.sent", data: { email_id: "example" } }), null);
  equal(emailReceipt({ type: "email.delivered" }), null);
});
