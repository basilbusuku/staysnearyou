import type { Enquiry } from "./whatsapp.ts";

const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

function date(value: string) {
  return new Date(value + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export function ownerEmail(e: Enquiry, reminder: boolean, site?: string) {
  if (!/^[1-9]\d{7,14}$/.test(e.phone)) throw Error("Invalid contact number");
  const name = escapeHtml(e.listings.name);
  const title = reminder ? "Update your calendar" : "New stay enquiry";
  const copy = reminder
    ? "Booking confirmed. These nights are blocked on StaysNearYou. Add them to your external calendar to avoid double bookings."
    : escapeHtml(e.guest_name) + " would like to know if your stay is available.";
  const portal = site && /^https:\/\/[a-z0-9.-]+\/?$/i.test(site)
    ? new URL("/mylistings", site).href : "";
  const url = reminder ? portal : "https://wa.me/" + e.phone;
  const note = reminder
    ? "If you’ve linked an iCal feed, select Sync now in My Listings after updating your calendar."
    : (portal ? `<a style="color:#006e59" href="${portal}">Open My Listings</a>` : "Open My Listings") +
      " to confirm or decline. These dates are still open.";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
</head>
<body style="margin:0;background:#f3f6f5;color:#202523;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${title} for ${name}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f5">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#fff;border:1px solid #e1e8e5;border-radius:22px">
<tr><td style="padding:28px 7%;text-align:left">
<div style="color:#006e59;font-size:23px;font-weight:bold;letter-spacing:-1.2px">staysnearyou</div>
<div style="margin-top:32px;font-size:11px;letter-spacing:1.7px;font-weight:bold;color:#00735c">MY LISTINGS</div>
<h1 style="font-size:26px;line-height:32px;letter-spacing:-0.8px;margin:9px 0 12px">${title}</h1>
<p style="font-size:16px;line-height:24px;margin:0 0 24px">${copy}</p>
<div style="background:#eef7f4;padding:18px;border-radius:14px;font-size:15px;line-height:24px;margin:0 0 22px;overflow-wrap:anywhere">
<strong>${name}</strong><br>
${date(e.arrival)} to ${date(e.departure)}<br>
${e.guests} ${e.guests === 1 ? "guest" : "guests"}
${reminder ? "" : `<br>+${e.phone}${e.email ? "<br>" + escapeHtml(e.email) : ""}`}
</div>
${url ? `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" bgcolor="#00745d" style="border-radius:28px">
<a href="${url}" style="display:block;padding:15px 12px;color:#fff;font-size:16px;font-weight:bold;text-decoration:none">${reminder ? "Open My Listings" : "Reply on WhatsApp"}</a>
</td></tr></table>` : ""}
<p style="font-size:14px;line-height:21px;color:#58635f;margin:20px 0 0">${note}</p>
</td></tr></table>
<div style="font-size:12px;line-height:18px;color:#58635f;padding:20px 0">StaysNearYou &nbsp; &middot; &nbsp; Kenya</div>
</td></tr></table>
</body>
</html>`;
}
