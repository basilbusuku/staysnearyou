# StaysNearYou | Design and delivery plan

## 1. Reference audit and choices

Reviewed in the browser on 17 December 2026 at 1265 × 720, scrolling each page to its footer.

* [Airbnb](https://www.airbnb.com/) served Nairobi inventory. Its first 200 pixels fit a brand, illustrated categories, host and profile controls and a raised three-part search pill. Scrolling leaves a compact search. At this width six near-square images fit per row with 12 px gaps, white hearts and translucent labels. Short two-line captions keep the next row close. The final area links to destinations and support.
* [Kasastay](https://www.kasastay.com/) puts search over a property photo, then trust messages, city discovery, grouped listings and a directory. Prefer Airbnb's faster path to the first listing. Keep the city links and stay duration choices. Omit payment claims, cars and unrelated services.
* [Logpom studio](https://www.kasastay.com/en/property/douala/logpom/studio-4-logpom-tradex-PI389459) moves from breadcrumbs, title and actions to a 2:1:1 gallery. The left column covers capacity, description, amenities, rules, surroundings, reviews and owner. The right panel keeps date and guest choices close to the action. Related stays and location links close the page.

## 2. Visual language

Use a white canvas, near-black text, muted secondary lines, minimal borders, emerald brand and custom illustrated tabs. Reserve green for identity, selections and actions. Use local Airbnb Cereal VF where installed, licensed DM Sans otherwise. Measured navigation 14/18 medium, field labels 12/16 medium, card titles 13/16 medium. Aim for 20 px section titles and 28 px detail titles. Use familiar icons with accessible names. Avoid emoji, long dashes, paragraphs in controls, fake verification and placeholder stars on live inventory.

## 3. Guest journey

1. Start on Kenyan collections with KSh rates per night or month. Explore a county, town or estate. Keep filters when opening a stay. Provide a map of approximate areas, price markers and a list alternative.
2. Select check-in, exclusive checkout and guests. Exclude dates blocked by imported calendars, owner holds or confirmed reservations. Differentiate unknown from available. Keep saved homes on the device until account sync exists.
3. Tap through photos. Show capacity, facilities, host, rules and area before any enquiry. Use a bottom action on phones. Offer a prefilled WhatsApp enquiry with dates, guests and property. No checkout or payment collection.
4. Production delivery requires a verified guest contact, explicit send and a unique request ID. Queue an approved WhatsApp template and an email copy independently. Retry failed channels only, record provider IDs and surface partial delivery. A chat handoff is never evidence of sending or booking.
5. The owner accepts or declines. Recheck inventory in a transaction with a database overlap constraint. On acceptance expose a private trip page with entrance pin, directions and host notes. Scope access to the booked guest and revoke after cancellation or checkout. Never include private coordinates in search payloads, public photos, caches or metadata.

## 4. Responsive behavior and states

Desktop uses horizontal rails, arrow controls, compact sticky search and a sticky detail panel. Tablet reduces card count. Phones use a single search prompt, swipeable rails, bottom navigation, full-width gallery and safe-area padding. Preserve pinch zoom, keyboard focus, native dialog escape and reduced motion.

| Situation | Artwork and recovery |
| --- | --- |
| No matches | Folded map and pin, reset filters |
| No saved homes | Postcard and heart, explore |
| No trips | Suitcase, find a stay |
| No listings | House, create a draft |
| Empty review queue | Checked clipboard, back to console |
| Offline | Disconnected landscape, retry |
| Missing listing | Map, return to search |

## 5. Owner and operator boundaries

Use mylistings.staysnearyou.com for My Listings and console.staysnearyou.com for Console. Keep local paths until DNS and role checks are ready. My Listings covers drafts, photos, rates, calendars and decisions. Console covers moderation, abuse reports and delivery exceptions. Require authenticated organization membership for owner records and separate staff authorization with audit logs. Keep service keys server-side.

## 6. Delivery sequence and release checks

* First deliver an interactive design preview using clearly identified sample inventory. Test empty states, saves, date conflicts, map zoom, galleries, narrow screens and reloads.
* Connect Supabase Auth and row-level policies for organizations, memberships, listings, private locations, feed secrets, blocked ranges, enquiries and notification jobs. Verify access using two unrelated owners and guests. Store images without EXIF coordinates.
* Support iCal file preview first. For live sync allow approved HTTPS providers, reject redirects and private networks, cap response size and duration, expand recurring events in Africa/Nairobi and preserve last good data on failure. Refresh every 15 minutes and before acceptance. Show stale state and reconciliation conflicts.
* Configure verified WhatsApp sender, approved template, email domain, webhook verification and rate limits before enabling delivery. Test in a sandbox with owner consent. Never contact sample owners.
* Validate overlapping confirmations, expired links, offline behavior and navigation from installed Android and iOS apps. Review third-party map tile capacity before public launch. Replace sample assets and prices with owner-approved data. Deploy with HTTPS and portable Node hosting. Retain database migrations and backups for the later VPS transition.
