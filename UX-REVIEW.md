# StaysNearYou interface review

Compared on 17 December 2026 using the public [Airbnb home](https://www.airbnb.com/), [Nairobi results](https://www.airbnb.com/s/Nairobi/homes), [Nairobi property](https://www.airbnb.com/rooms/1689098785619396003), [KasaStay home](https://www.kasastay.com/en), [property results](https://www.kasastay.com/en/property/search) and [Logpom property](https://www.kasastay.com/en/property/douala/logpom/studio-4-logpom-tradex-PI389459).

| Area | Reference pattern | StaysNearYou decision |
| --- | --- | --- |
| Home and header | Airbnb groups stays by destination. KasaStay gives city counts. | Keep existing search, category tabs and rails. Show counts by city in Explore Kenya for the current stay length. |
| Results | KasaStay offers sorting. Airbnb places quick amenities next to filters. | Add budget, property type, minimum bedrooms, amenities, sorting and matching counts. Only offer amenities present in the inventory. |
| Map | People switch between locations and comparable prices. | Keep search criteria when switching views. Show nightly totals for chosen dates. Group properties with identical approximate coordinates into a selectable list. |
| Property | Both sites combine galleries, host information, amenities, rules and related properties. | Keep these sections. Add keyboard and touch photo navigation and shortcuts to overview, amenities, location and availability. |
| Enquiry | Airbnb gives a trip total. KasaStay shows the request beside the stay details. | Show nightly multiplication through enquiry. Keep monthly rates explicit since hosts have no partial-month rule. Keep mobile dates editable. No checkout or payment. |
| Saved and Trips | Private account areas require sign-in on reference sites. | Retain local favourites, optional guest accounts and confirmation-gated directions. |
| My Listings and Console | External management areas were outside the public comparison. | Keep the existing owner inbox, listing editor and access boundaries. |

Real reviews, verified-host labels, nearby points of interest and other properties by the same host need reliable data. Never infer common ownership from a displayed name or expose the private entrance pin for local recommendations.

## Public booking review, 18 December 2026

### Airbnb

The [Nairobi search](https://www.airbnb.com/s/Nairobi/homes) combines destination, dates, guest count, amenity shortcuts and price context. The [dated property page](https://www.airbnb.com/rooms/1689098785619396003) showed a two-night KES total, cancellation terms and a reserve button with a clear pre-charge disclosure. Airbnb describes the payment moment and payout separately. Most reservations charge at confirmation, while schedules vary by reservation and payment plan. See [When you’ll pay](https://www.airbnb.com/help/article/92).

### KasaStay

The [home page](https://www.kasastay.com/en) separates short and long stays and other categories. [Search](https://www.kasastay.com/en/property/search) offers sorting and filters. The [Logpom listing](https://www.kasastay.com/en/property/douala/logpom/studio-4-logpom-tradex-PI389459) combines owner information, availability, booking requests and a support link. The [FAQ](https://www.kasastay.com/en/faq) describes short-stay online booking, direct long-stay arrangements, mobile money, card payments and owner payouts after stays. Footer logos alone do not establish which options are live.

Neither review involved a purchase, real checkout submission or access to vendor dashboards. Private payment providers, plugins and socket protocols cannot be identified reliably from these public interfaces.

### StaysNearYou

- Keep Kenyan destinations, short and long stays, map/list views, saved stays and trips. The booking guide explains contact, host confirmation, cancellation terms and directions. No checkout, payment collection or payout service is integrated.
- Verified badges come from the Supabase catalog. Samples carry no verification claim. Revoking verification hides published stays while leaving existing bookings, directions and the owner inbox available. Reverification and publication remain independent.
- My Listings accepts one outstanding verification request per active owner with a pending stay. Console staff use Owners, Requested to review it. Internal moderation reasons stay private.
- Device sharing uses the native share sheet when available, with a copyable canonical stay URL. Account recovery and session parameters are omitted.
- Integration checks cover Supabase Auth, database permissions, signed storage images, map locations and calendar blocks. Dashboard data refreshes on focus and by polling. The enquiry inbox is the primary delivery channel. External WhatsApp and email senders remain pending.
- Before launch, check compromised-password protection, sender configuration, production redirects, payment-free wording and the sample inventory fallback. External delivery and device-level sharing still need testing on production devices.
The Supabase security advisor reported that leaked-password protection is disabled. It also reported three private tables with RLS and no direct policies. They intentionally deny direct client access and are accessed through scoped functions.

## Responsive redesign and release checks

Reviewed the public [Airbnb homepage](https://www.airbnb.com/), [KasaStay city search](https://www.kasastay.com/en) and [Logpom detail page](https://www.kasastay.com/en/property/douala/logpom/studio-4-logpom-tradex-PI389459) again. The review covered public pages and visible controls. The integration list below describes StaysNearYou.

- Airbnb puts destination rows, dates, guests and local pricing close together. Keep rates in KSh, search criteria visible on mobile, and the save control on the listing.
- KasaStay separates city discovery from property details. Four Kenya guides now link to bounded maps without exposing property pins. Guide photographs illustrate locations and are never presented as available inventory.
- On an empty catalogue, searching for Karen suggests the Nairobi guide. A guide opens the area map and, when matching listings exist, offers a listing search. The map button searches geographically. The listings button searches by name and keeps dates and guest count.
- Guest enquiries go directly to hosts. No checkout or payment provider is part of this flow.

### Verification record

| Surface | Checked | Still needs live verification |
| --- | --- | --- |
| Build | Next.js production build, TypeScript, ESLint, 26 tests with tsx | Vercel deployment of the reviewed revision |
| Layout | Home, property, My Listings and Console at 320, 375, 390, 768, 930, 1024 and 1440 CSS pixels | Physical iOS and Android devices and installed PWA |
| Search and map | All four guide map headings, Nairobi tiles, clearing bounds, filters dialog, short and monthly tabs | Published listing and calendar availability |
| Sample booking | Nairobi results, save and unsave, gallery, Dec 23 to 26 for two, KSh 13,500, contact form | Host delivery and confirmation |
| Public endpoints | Home, Console, My Listings, manifest, service worker, offline page, app icons, coast image, Supabase Auth settings and catalogue returned HTTP 200 | Offline navigation after installation and production auth callbacks |

### Service boundaries

- Supabase Auth handles sign-up and session recovery. The deployment origin must be permitted for guest and My Listings callbacks. Supabase Storage signs listing photos.
- Signed-in favourites subscribe to a private Supabase Broadcast topic per user. A change signals a fresh read of saved_stays under row security. Reconnect, tab focus, tab visibility and a 30-second fallback cover missed signals. Device-local sample saves cannot demonstrate cloud sync.
- Leaflet displays OpenStreetMap tiles. Search uses app data. Arrival directions require confirmation.
- Owner flows use account_access, request_verification, submit_listing and sync-calendar. Console uses console_rows and moderate. The browser checks opened both dashboards without modifying records.
- submit_enquiry and guest_trips connect guests to hosts. Check notify-host with a controlled recipient and verified Resend and WhatsApp senders before declaring notifications ready. No external message was sent in this review.

### Mobile and Realtime follow-up

- Apply migration `20261222073000_saved_stay_broadcast.sql` once in each new environment. It is already applied to the StaysNearYou Supabase project. The frontend can be rolled out independently.
- The production build ran locally with 30 passing automated tests. Browser checks covered Home, Map, property details, Trips, My Listings and Console at 320, 390, 768 and 1440 CSS pixels. The mobile guide sheet closed on a downward drag. The calendar respected blocked dates.
- Two authenticated SDK sessions verified insert and delete notifications against a temporary listing. The guest could join their own topic and was denied access to the test owner's topic. A separate physical-device test is still needed on the updated frontend.
- For offline QA, visit a property after the service worker activates. Disconnect, reload the same tab and check the last seen rates. The fallback reads at most six public summaries for up to 24 hours in that tab. Sign-out and clearing recent history clear the snapshot. No signed photo URLs, directions, availability or enquiry records belong in the fallback. Reconnect to refresh.
