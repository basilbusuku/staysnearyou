# Featured stays

Verified owners with published listings can purchase 30 days in the sponsored homepage collection. Standard placement and guest enquiries remain free. Each renewal needs a new M-PESA authorization. The application never collects a PIN. The feature is disabled without server configuration.

## Activation

1. Use a commercial hosting plan for paid operation. Apply `supabase/migrations/20261222090000_featured_owners.sql` after the existing migrations. Verify the latest deployed private.catalog implementation matches the launch guards migration before replacing it.
2. Configure a staging deployment with its own Supabase project. Store SUPABASE_SECRET_KEY, MPESA_KEY, MPESA_SECRET and MPESA_PASSKEY as server secrets. Set MPESA_MODE to sandbox, MPESA_ORIGIN to the exact HTTPS origin without a trailing slash, FEATURED_KES to the approved whole-shilling price, and MPESA_SHORTCODE and MPESA_TILL to the Daraja simulator's test paybill for sandbox mode. Never prefix these with NEXT_PUBLIC or put real values in Git.
3. Use a verified test owner with an approved test property and the simulator phone. Open My Listings, send a test prompt, and verify status, cancellation, late callbacks and expiry. Sandbox orders must never appear in the sponsored rail.
4. For production, enable M-PESA Express Buy Goods for the business. Confirm the approved business shortcode and destination till separately with Safaricom. Replace the test credentials, shortcode, till and origin with production values. Switch MPESA_MODE to production only after sign-off and redeploy. Reconcile a controlled transaction against the till statement before opening sales.

See [Safaricom M-PESA Express](https://developer.safaricom.co.ke/apis/MpesaExpressSimulate) and [Express Query](https://developer.safaricom.co.ke/apis/MpesaExpressQuery).

## Operations

The callback at /api/membership/callback only signals the server to check status. It cannot grant placement. An authenticated provider query must match both stored request identifiers. The dashboard retries pending checks when opened. No scheduled worker is installed.

A prompt that times out before returning identifiers stays under review. Use the SNY reference plus the first eight order UUID characters, timestamp and amount to reconcile with Safaricom. Investigate unmatched transactions before retrying. Never grant a placement from a customer screenshot or callback alone. Pending orders block repeat charges. Review unresolved payments, reversals, refunds and ledger retention before paid launch. Orders reference owners with deletion restricted to preserve transaction history.
