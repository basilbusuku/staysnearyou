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
