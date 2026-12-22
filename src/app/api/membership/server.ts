import { createClient } from "@supabase/supabase-js";
import { merchant, daraja, outcome } from "@/lib/daraja";
import { supabaseConfig } from "@/lib/supabase/config";

export function billing() {
  const m = merchant(process.env);
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!m || !secret) return null;
  const db = createClient(supabaseConfig().url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const orders = () => db.from("featured_orders");
  async function reconcile(checkout: string) {
    // A callback is just a wake-up signal. Only an authenticated Daraja query can grant placement.
    const { data, error } = await orders()
      .update({ checked_at: new Date().toISOString() })
      .eq("checkout", checkout)
      .eq("state", "pending")
      .eq("sandbox", m!.sandbox)
      .lt("checked_at", new Date(Date.now() - 8000).toISOString())
      .select("merchant_request")
      .maybeSingle();
    if (error) throw error;
    if (!data) return;
    const result = await daraja(m!, { checkout });
    const state = outcome(result, checkout, data.merchant_request);
    if (state === "pending") return;
    const expires_at =
      state === "paid"
        ? new Date(Date.now() + 30 * 86400000).toISOString()
        : null;
    const updated = await orders()
      .update({ state, expires_at })
      .eq("checkout", checkout)
      .eq("state", "pending");
    if (updated.error) throw updated.error;
  }
  return { m, db, orders, reconcile };
}

export function reply(
  state: string,
  status = 200,
  extra: Record<string, unknown> = {},
) {
  return Response.json(
    { state, ...extra },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
