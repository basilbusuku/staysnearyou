# StaysNearYou WhatsApp activation

Keep the sender disabled until the business account and templates are ready. Guests never need to open WhatsApp. Messages originate from the platform number. Owners contact the supplied guest number to respond.

## Sender

Use [Meta’s WhatsApp Business Platform](https://www.postman.com/meta/whatsapp-business-platform/request/o65u5m5/send-message-template-text). In the [Supabase secrets dashboard](https://supabase.com/dashboard/project/kkyqysebxbsxavsjbuxd/functions/secrets), store the following server-only values.

| Name | Value |
| --- | --- |
| WHATSAPP_ACCESS_TOKEN | System user token with whatsapp_business_messaging and sender access |
| WHATSAPP_PHONE_NUMBER_ID | Meta sender phone number ID |
| WHATSAPP_BUSINESS_NUMBER | Sender number including country code, digits only |
| META_APP_SECRET | App secret for webhook HMAC verification |
| WHATSAPP_VERIFY_TOKEN | Random verification token matching the webhook settings |
| WHATSAPP_TEMPLATE_LANGUAGE | Approved template locale, defaults to en_US |
| WHATSAPP_GRAPH_VERSION | Supported version shown in Meta's API Setup, including the v prefix. Defaults to v27.0 |

Subscribe to the messages field at `https://kkyqysebxbsxavsjbuxd.supabase.co/functions/v1/notify-host`. Never use a public Next.js variable for these secrets. Configure the access token last.

## Templates

Submit the following two body-only templates with positional text parameters for Meta approval. Keep the parameter order and language consistent with the function.

**stay_booking_enquiry**

> Hi {{1}}, is your {{2}} available from {{3}} to {{4}} for {{5}} guests? Guest name {{6}}. WhatsApp {{7}}. Email {{8}}. Please respond to the guest directly and update My Listings.

**stay_calendar_reminder**

> Booking confirmed for {{1}} from {{2}} to {{3}}. Please add the reservation to your external calendar and sync it in My Listings.

Use fictional examples for review. For the enquiry use Amina, Kilimani Studio, 2027-04-08, 2027-04-11, 2, Test Guest, +12025550123 and guest@example.com in that order. For the reminder use Kilimani Studio, 2027-04-08 and 2027-04-11.

## Verification

Owners connect once from My Listings by sending the displayed verification from their listing number. The token expires after 15 minutes. A signed webhook must match the number and token. Owners can disconnect in the portal or reply STOP. Follow the [WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy).

After activation, use an opted-in test owner and submit a test enquiry. Verify one WhatsApp notification and one independent email job. Confirm in My Listings and verify the calendar reminder. Provider acceptance and delivery are separate states. Inspect delivery status in owner_notifications. Unverified numbers never receive alerts. Only requests created after connection qualify.
