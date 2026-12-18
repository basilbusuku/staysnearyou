# Production notifications

Booking requests go to My Listings. Resend and Meta run independently in the Supabase `notify-host` worker. No guest needs to open WhatsApp. Keep the owner inbox available even if both external providers are offline.

## Resend

1. Register a domain you control. Add a sending domain such as `mail.example.com` in [Resend Domains](https://resend.com/domains). Publish the exact DNS records Resend supplies and wait for verification. Keep existing inbound mail routing intact.
2. Create a sending-only API key scoped to that domain. Use [Supabase function secrets](https://supabase.com/dashboard/project/kkyqysebxbsxavsjbuxd/functions/secrets) for credentials. Never use a NEXT_PUBLIC variable, commit a key or paste it into chat.
3. Set `APP_ORIGIN` to the final HTTPS web origin and `ENQUIRY_FROM` to a verified sender such as `StaysNearYou <bookings@mail.example.com>`. Replace the example domain throughout.
4. Add a [Resend webhook](https://resend.com/webhooks) at `https://kkyqysebxbsxavsjbuxd.supabase.co/functions/v1/notify-host?provider=resend`. Subscribe to email.delivered, email.bounced, email.failed, email.suppressed and email.complained. Copy its signing secret to `RESEND_WEBHOOK_SECRET`. The worker verifies the signed body and timestamp before matching an email provider ID. A delivered event indicates recipient mail server acceptance. It cannot establish that the owner read it.
5. Review pending jobs below, then set `RESEND_API_KEY` last. Booking email goes to the owner's confirmed Supabase Auth address. The guest address is optional and used for replies.

## Account email

For verification and recovery, configure [Supabase SMTP](https://supabase.com/dashboard/project/kkyqysebxbsxavsjbuxd/auth/smtp) separately. Use host `smtp.resend.com`, port `465`, username `resend`, a dedicated Resend sending key as password and a sender such as `accounts@mail.example.com`. Use StaysNearYou as the display name. Disable tracking for auth links. Set the HTTPS Site URL and allowed redirects from README.md. Test both flows with a consenting non-team mailbox. See [Resend's Supabase guide](https://resend.com/docs/send-with-supabase-smtp).

## WhatsApp

Create a business app in [Meta for Developers](https://developers.facebook.com/apps/), add WhatsApp, register a dedicated business number and complete Meta's required checks. Follow [WhatsApp setup](WHATSAPP.md) for the two template bodies, credentials and callback. Subscribe to messages and verify a consenting owner's number through My Listings. Keep the sender token unset until approval and queue review.

## Activation checks

Execute this read-only query in the project's SQL editor before enabling either sender. Eligible jobs can be released on the next scheduler run. If any appear, check their age and purpose before enabling the channel.

```sql
select channel, kind, count(*) as pending, min(created_at) as oldest
from public.owner_notifications
where accepted_at is null and attempts < 8
  and created_at > now() - interval '12 hours'
group by channel, kind;
```

Use a consenting owner and test listing. Submit one enquiry, confirm it in My Listings, and verify both external channels for each event. Check provider logs if a job remains accepted without a receipt. Confirm STOP disables WhatsApp while email still works. Verify delivery in the receiving inbox and on the handset before launch.

```sql
select channel, kind, delivery, attempts, created_at, accepted_at
from public.owner_notifications order by created_at desc limit 20;
```

To pause a channel, remove only its sending credential in Supabase. Previously queued jobs remain eligible within the retry window. Keep webhook signing secrets in place for outstanding receipts.
