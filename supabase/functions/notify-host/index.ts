import { ownerEmail } from "./email.ts";
import { validResendSignature, emailReceipt } from "./resend.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { templateMessage, validSignature } from "./whatsapp.ts";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const key = Deno.env.get("RESEND_API_KEY");
const from = Deno.env.get("ENQUIRY_FROM");
const receiptSecret = Deno.env.get("RESEND_WEBHOOK_SECRET");
const waToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
const sender = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
const business = Deno.env.get("WHATSAPP_BUSINESS_NUMBER");
const appSecret = Deno.env.get("META_APP_SECRET");
const verify = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
const version = Deno.env.get("WHATSAPP_GRAPH_VERSION") || "v27.0";
const enabled = Boolean(
  /^v\d+\.\d+$/.test(version) &&
  waToken &&
  sender && /^\d+$/.test(sender) &&
  appSecret &&
  verify &&
  business &&
  /^[1-9]\d{7,14}$/.test(business),
);

async function webhook(request: Request) {
  if (request.method === "GET") {
    const params = new URL(request.url).searchParams;
    if (params.get("setup") === "1")
      return Response.json(
        { business: enabled ? business : null },
        {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store",
          },
        },
      );
    if (
      verify &&
      params.get("hub.mode") === "subscribe" &&
      params.get("hub.verify_token") === verify
    ) {
      return new Response(params.get("hub.challenge"));
    }
    return new Response(null, { status: 403 });
  }
  const bytes = await request.arrayBuffer();
  if (
    !appSecret ||
    !sender ||
    !(await validSignature(
      bytes,
      request.headers.get("x-hub-signature-256") ?? "",
      appSecret,
    ))
  ) {
    return new Response(null, { status: 403 });
  }
  const body = JSON.parse(new TextDecoder().decode(bytes));
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (value?.metadata?.phone_number_id !== sender) continue;
      for (const message of value.messages ?? []) {
        const text = message.text?.body?.trim() ?? "";
        const phone = message.from;
        if (!/^254[17]\d{8}$/.test(phone)) continue;
        const match = text.match(/^CONNECT ([\da-f-]{36})$/i);
        if (match) {
          const { error } = await db
            .from("host_whatsapp")
            .update({ verified_at: new Date().toISOString(), challenge: null })
            .eq("phone", phone)
            .eq("challenge", match[1])
            .gt("expires_at", new Date().toISOString());
          if (error) throw error;
        } else if (/^stop$/i.test(text)) {
          const { error } = await db
            .from("host_whatsapp")
            .delete()
            .eq("phone", phone);
          if (error) throw error;
        }
      }
      for (const status of value.statuses ?? []) {
        if (!["delivered", "read", "failed"].includes(status.status)) continue;
        const { error } = await db
          .from("owner_notifications")
          .update({ delivery: status.status })
          .eq("channel", "whatsapp")
          .eq("provider_id", status.id)
          .in("delivery", status.status === "read" ? ["accepted", "delivered"] : ["accepted"]);
        if (error) throw error;
      }
    }
  }
  return new Response("ok");
}

Deno.serve(async (request) => {
  if (new URL(request.url).searchParams.get("provider") === "resend") {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (!receiptSecret || !request.headers.has("svix-signature"))
      return new Response(null, { status: 403 });
    const raw = await request.text();
    if (!(await validResendSignature(request.headers, raw, receiptSecret)))
      return new Response(null, { status: 403 });
    let receipt;
    try {
      receipt = emailReceipt(JSON.parse(raw));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (receipt) {
      const { error } = await db.from("owner_notifications")
        .update({ delivery: receipt.delivery })
        .eq("channel", "email")
        .eq("provider_id", receipt.id)
        .in("delivery", receipt.delivery === "delivered" ? ["accepted"] : ["accepted", "delivered"]);
      if (error) return new Response(null, { status: 500 });
    }
    return new Response(null, { status: 204 });
  }
  if (request.method === "GET" || request.headers.has("x-hub-signature-256"))
    return webhook(request);
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const token = request.headers.get("x-schedule-token");
  if (!token) return new Response(null, { status: 401 });
  const { data: auth } = await db
    .from("calendar_scheduler")
    .select("token")
    .single();
  if (!auth || token !== auth.token) return new Response(null, { status: 403 });
  const channels = [
    ...(key && from ? ["email"] : []),
    ...(enabled ? ["whatsapp"] : []),
  ];
  if (!channels.length)
    return Response.json({ configured: false }, { status: 503 });
  const { data: jobs, error } = await db
    .from("owner_notifications")
    .select(
      "id,channel,recipient,created_at,attempts,kind,enquiries!inner(status,guest_name,phone,email,arrival,departure,guests,message,listings!inner(name,owner,phone,host))",
    )
    .in("channel", channels)
    .is("accepted_at", null)
    .lte("next_attempt", new Date().toISOString())
    .lt("attempts", 8)
    .gt("created_at", new Date(Date.now() - 43200000).toISOString())
    .order("channel", { ascending: false })
    .order("created_at")
    .limit(10);
  if (error) return new Response(null, { status: 500 });
  let accepted = 0;
  for (const job of jobs) {
    const { data: lock } = await db
      .from("owner_notifications")
      .update({
        attempts: job.attempts + 1,
        next_attempt: new Date(
          Date.now() + Math.min(3600000, 300000 * 2 ** job.attempts),
        ).toISOString(),
      })
      .eq("id", job.id)
      .eq("attempts", job.attempts)
      .is("accepted_at", null)
      .select("id")
      .maybeSingle();
    if (!lock) continue;
    try {
      const enquiry = job.enquiries;
      const reminder = job.kind === "reminder";
      if (enquiry.status !== (reminder ? "confirmed" : "pending")) {
        await db
          .from("owner_notifications")
          .update({ attempts: 8 })
          .eq("id", job.id);
        continue;
      }
      if (job.channel === "whatsapp") {
        const home = enquiry.listings;
        const { data: recipient, error } = await db
          .from("host_whatsapp")
          .select("phone")
          .eq("owner", home.owner)
          .eq("phone", job.recipient)
          .not("verified_at", "is", null)
          .lte("verified_at", job.created_at)
          .maybeSingle();
        if (error) continue;
        if (!recipient || recipient.phone !== home.phone) {
          await db
            .from("owner_notifications")
            .update({ attempts: 8, delivery: "opted_out" })
            .eq("id", job.id);
          continue;
        }
        const payload = templateMessage(
          enquiry,
          recipient.phone,
          reminder,
          Deno.env.get("WHATSAPP_TEMPLATE_LANGUAGE") || "en_US",
        );
        const res = await fetch(
          "https://graph.facebook.com/" + version + "/" + sender + "/messages",
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + waToken,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(8000),
          },
        );
        const response = await res.json();
        const provider_id = response.messages?.[0]?.id;
        if (res.ok && provider_id) {
          const { error: saveError } = await db
            .from("owner_notifications")
            .update({
              accepted_at: new Date().toISOString(),
              provider_id,
              delivery: "accepted",
            })
            .eq("id", job.id);
          if (saveError) {
            console.warn("WhatsApp acceptance could not be recorded", job.id);
            continue;
          }
          accepted++;
        } else {
          await db
            .from("owner_notifications")
            .update({
              delivery: "error_" + (response.error?.code ?? res.status),
            })
            .eq("id", job.id);
        }
        continue;
      }
      const {
        data: { user },
      } = await db.auth.admin.getUserById(enquiry.listings.owner);
      if (!user?.email_confirmed_at || !user.email) continue;
      const text = reminder
        ? [
            "Booking confirmed for " + enquiry.listings.name + ".",
            enquiry.arrival + " to " + enquiry.departure,
            "Add these dates to your external calendar now. StaysNearYou already blocks the nights. Open My Listings and use Sync now after updating your calendar.",
          ].join("\n\n")
        : [
            enquiry.message,
            "Guest: " + enquiry.guest_name,
            "WhatsApp: https://wa.me/" + enquiry.phone,
            enquiry.email ? "Email: " + enquiry.email : "",
            "Open My Listings to confirm or decline.",
          ]
            .filter(Boolean)
            .join("\n\n");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "stay-" + job.id,
        },
        body: JSON.stringify({
          from,
          to: [user.email],
          subject: reminder
            ? "Booking confirmed | Update your calendar"
            : "New stay enquiry | StaysNearYou",
          text,
          html: ownerEmail(enquiry, reminder, Deno.env.get("APP_ORIGIN")),
          ...(!reminder && enquiry.email ? { reply_to: enquiry.email } : {}),
        }),
      });
      if (res.ok) {
        const { id } = await res.json();
        if (!id) continue;
        const { error } = await db
          .from("owner_notifications")
          .update({
            accepted_at: new Date().toISOString(),
            provider_id: id,
            delivery: "accepted",
          })
          .eq("id", job.id);
        if (error) throw error;
        accepted++;
      } else {
        await db.from("owner_notifications")
          .update({ delivery: "error_" + res.status })
          .eq("id", job.id);
      }
      await new Promise((resolve) => setTimeout(resolve, 550));
    } catch {
      console.warn("Notification will retry", job.id);
    }
  }
  return Response.json({ accepted });
});
