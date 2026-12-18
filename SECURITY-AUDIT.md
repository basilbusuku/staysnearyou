# StaysNearYou release review

18 December 2026 · Hold public launch pending the checks below.

## Required before launch

1. Supabase Free leaves native leaked-password protection disabled. Enable it under Authentication > Sign In / Providers > Email on Pro or higher, save and rerun Security Advisor. The app checks new passwords on sign-up and recovery with [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords). It sends a five-character hash prefix, with padding requested, only on submission. The provider sees the browser IP. A lookup failure blocks submission. Existing sign-ins keep working. Clients calling Auth directly can skip the browser check. See [Supabase password security](https://supabase.com/docs/guides/auth/password-security).
2. Configure production HTTPS, the Auth Site URL and exact guest and owner recovery redirects. Connect [production SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and test confirmation, expired links, recovery and sign-in using a non-team mailbox. The default sender is restricted to team addresses.
3. Configure and verify owner delivery using README.md and WHATSAPP.md. Five recent background HTTP responses were 503 with delivery unconfigured. A successful scheduler run alone does not prove delivery. Review pending jobs before enabling providers. Verify receipt, retries and confirmation reminders with consenting recipients.
4. Deploy the matching frontend with sample stays disabled. Reload old tabs. Older clients used the host phone to detect live listings. Approve real inventory and run a controlled booking on the final domain, including real photo upload, manual and scheduled iCal refresh, directions through checkout and cancellation. Test low-connectivity recovery and installation on physical Android and iOS devices.

## Applied

- Supabase Auth accepted a 12-character minimum and recent authentication for password changes. No billing or existing passwords changed.
- Database migration 20261218053152 removes host phone numbers from public results, marks unsynced feeds stale, protects confirmed pins through checkout, and prevents deletion with active pending or confirmed stays. Suspended owners lose private photo access. Previously issued signed links can remain usable until expiry.
- Calendar function version 4 reads manual import targets using caller permissions. Service credentials remain inside the worker. Both workers check authorization internally.
- The production build excludes sample fallback by default, distinguishes connection errors from empty inventory, and limits framing, object embedding, base URLs and form destinations. The service worker caches the offline document only.

## Evidence and scope

- All 17 automated tests passed, including password privacy and outage cases, availability, discovery, contact normalization, email rendering and WhatsApp signatures. Lint, production build and npm audit passed. No known npm vulnerabilities were reported.
- Enquiry, guest trip and Console SQL suites passed after migration. Fixtures rolled back. No test listings, test identities or enquiries remained. All public and private application tables have RLS. Anonymous users had no direct table reads in either schema. Authenticated users had no direct private table reads. Three informational RLS notices cover intentionally closed staff, member and moderation tables. The native password warning remains.
- Both workers returned 401 for unauthenticated POST requests. A synthetic live password range lookup succeeded. No actual user password was tested.
- Local production checks covered the homepage, map empty state, owner drafts, Console and My Trips. Eight routes and PWA resources returned HTTP 200 with security headers. Separate component checks covered map pins, stay links, totals and Console decisions.
- This review covered source, configuration and functional regressions. It did not exercise live third-party delivery, production hosting, load capacity, backup restoration or a full physical-device matrix. Verify administrator MFA, abusive submission controls, monitoring and restore procedures before opening public traffic.
