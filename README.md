# StaysNearYou

See [Production notifications](NOTIFICATIONS.md) for Resend, Supabase SMTP and WhatsApp activation.

Next.js App Router, TypeScript, Tailwind CSS and Supabase. See [the design plan](PLAN.md) and [sample photography](PHOTOS.md).

## My Listings

Open `/mylistings` to register or sign in with Supabase Auth. The editor saves drafts between steps. Upload up to 16 photos, choose the cover, add rates in KSh and set an entrance pin. Any signed-in account can list its own property. Unpublish from the management menu before changing the calendar link. Edits to a published listing become visible as they are saved.

Guests see published homes, the host name and WhatsApp number, rounded coordinates and unavailable dates. Photos use signed URLs valid for one hour. The browser resizes uploaded images and strips location metadata by rendering a new JPEG. Keep addresses out of public text and images.

## Booking enquiries

Guests provide a name, WhatsApp number and optional email. Next creates a request in the host inbox without opening another app. No payments are collected. The WhatsApp mark uses the Simple Icons vector.

Sign-in is optional. Trips shows requests submitted while signed in on any device using the same Supabase account. A guest cannot claim a previous anonymous enquiry by matching a phone number or email. The precise entrance pin appears for a confirmed stay through the checkout date in Nairobi time. Sample stays remain local previews. In Supabase Auth allow the guest origin, its recovery URL `/?recovery=1`, and the owner URLs below.

WhatsApp activation is pending. The [activation notes](WHATSAPP.md) cover sender setup, templates and owner opt-in.

Confirm or decline under Booking enquiries in My Listings. Confirmation immediately reserves the nights and queues a reminder to add the reservation to the external calendar. Removing a confirmed booking releases the internal block. Remove it from the external calendar as well. The database deletes enquiry contact records 90 days after checkout.

For automatic email notifications set `RESEND_API_KEY` and `ENQUIRY_FROM` in Supabase Edge Function Secrets using a verified Resend sender. The `notify-host` function uses the scheduler token and the owner's verified Auth email. The database queues delivery on submission and confirmation. Retries run every five minutes with backoff, up to eight attempts within twelve hours. Configuring the sender can release queued mail in this window. No guest contact data is sent to an email address supplied as the listing recipient by a browser.

Production shows an empty catalogue until the first stay is approved. For local previews only, set `NEXT_PUBLIC_SHOW_SAMPLE_STAYS=true` before building. Sample requests and guest saves use local storage under `sny-preview-v1`. Console and signed-in trips use Supabase.

## Property discovery

Move or zoom the map and choose **Search this area**. The list keeps that area until you clear it or start a new destination search. Map filtering uses approximate public coordinates. Suggestions count stays matching the selected dates, guest count, stay type and filters.

Signed-in saves for real listings use `public.saved_stays` with owner-only access. The app refreshes on focus, on return to the tab and every 30 seconds while visible. Signed-out visitors can import device saves from Saved after signing in. Sample saves always stay local. Recently viewed stores up to 12 IDs on the device, separately for each account, with a Clear history action.

Run `tests/saved.sql` as a single transaction against a migrated test database to verify account isolation, duplicate handling, unpublished listing rejection and removal.

Run `npx tsx --test tests/*.test.ts`, `npm run lint` and `npm run build` before release. See [the security audit](SECURITY-AUDIT.md) for the password policy and outstanding launch checks.

## Calendar imports

Link one direct HTTPS calendar export per listing or upload a one-time .ics snapshot. The Edge Function accepts selected Airbnb, Booking.com, Vrbo, HomeAway and Google Calendar hosts. The function rejects redirects and files over 1 MB. Use individual overnight reservations in Nairobi time, UTC or calendar dates. Recurrence is unsupported. Checkout is exclusive. Cancelled and transparent events are ignored.

The scheduled job runs every 15 minutes. On failure the last valid blocks stay in place. Refresh manually from the Calendar step. Provider changes can take time to arrive. Confirm availability with the host.

## Local development

Use Node.js 22 and npm. Run `npm ci`, copy `.env.example` to `.env.local` if needed and supply the project's publishable key. Run `npm run dev` and open the localhost URL printed by Next.js.

Database migrations under `supabase/migrations` are already applied to the linked project. For another project update both scheduler URLs before applying them. Deploy `sync-calendar` and `notify-host` using the function configuration in `supabase/config.toml`. Never put service credentials in public environment variables.

Configure the project Auth Site URL and allowed redirects for the app origins, including `/mylistings` and `/mylistings?recovery=1`. Verify delivery and confirmation links with the intended email provider before launch. Use `npx tsx --test tests/calendar.test.ts` for the date tests.

## Production and device checks

Run `npm run lint`, `npm run build` and `npm start`. Both public environment variables must be set at build time. The same Node.js build can run behind an HTTPS reverse proxy on a VPS.

Test installation over HTTPS or localhost. The production service worker only caches the offline page. After registration, disconnect and reload to check the fallback, then reconnect and tap Try again. Increment the cache version in `public/sw.js` when changing the fallback. Use a different localhost port for development to avoid an existing worker.

The Supabase MCP connection belongs to Codex on the developer machine. It is independent of app credentials. Supabase skills are in `.agents/skills`.

## Email templates

Email confirmation and password recovery use Supabase Auth. Local Supabase loads the two HTML files under `supabase/templates` from `config.toml`. Hosted Auth keeps its current templates until you apply the subjects and HTML in Authentication > Email > Templates. Keep the Supabase confirmation URL variable intact. The built-in sender is for development with project team addresses. For local testing allow the exact app origin and the guest and owner paths above, including `/?recovery=1`. Open the email on the same browser that requested it for the PKCE exchange.

The owner HTML and plain text versions ship together when you deploy `notify-host`. Set the optional Edge Function secret `APP_ORIGIN` to the public HTTPS site origin once available to include My Listings links. Leave it unset during local testing. Supabase Auth does not send booking mail.

## Console

Open `/console` and sign in with an existing verified staff account. The legacy `/#console` address also works. Staff membership is a private allowlist of Auth UUIDs. Only a trusted database operator can add or revoke membership. Verify the account first and use its exact UUID. Neither browser metadata nor owner verification grants admin access.

In Owners, check the host details and independently verify identity and permission to list before selecting Verify owner. In Listings, review the submitted photos, details and rates. Approval publishes the stay. Rejection takes the listing offline and shares feedback in My Listings. Editing listing content returns it to draft, while calendar imports preserve the review state. Revoking verification or suspending a user takes published listings offline. Restoring access never automatically republishes them.

Suspension blocks hosting and signed-in enquiry submission. Guests can still use public features, including anonymous enquiries. Admins monitor enquiries without changing booking decisions. The record of moderation decisions in `private.moderation_log` stores actor, action, subject, reason and time. Keep internal reasons concise and avoid collecting sensitive documents.

Run `tests/console.sql` as one transaction against a Supabase test database with all migrations applied. It rolls back the fixtures and notification jobs.

### Verification requests

An active owner with a pending stay can use Request verification in My Listings. Requests appear in Console under Owners > Requested. Repeated requests are idempotent. The owner sees the review status but never the internal reason for revocation. Verify identity and listing authority before confirming. Reverification does not automatically publish a listing. Existing confirmed bookings retain their original dates and directions during revocation.
