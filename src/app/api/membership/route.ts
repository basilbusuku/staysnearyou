import { billing, reply } from "./server";
import { daraja } from "@/lib/daraja";

export async function POST(req: Request) {
  const service = billing();
  if (!service) return reply("disabled");
  const { m, db, orders, reconcile } = service;
  if (
    req.headers.get("origin") !== m.origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply("forbidden", 403);
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return reply("unauthorized", 401);
  try {
    const {
      data: { user },
    } = await db.auth.getUser(token);
    if (!user?.email_confirmed_at) return reply("unauthorized", 401);
    const body = await req.json();
    const plan = { amount: m.amount, sandbox: m.sandbox };
    const latest = async () => {
      const { data, error } = await orders()
        .select("id,state,expires_at,checkout,created_at")
        .eq("owner", user.id)
        .eq("sandbox", m.sandbox)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    };
    let order = await latest();
    if (order?.state === "pending" && order.checkout) {
      await reconcile(order.checkout);
      order = await latest();
    }
    if (order?.state === "paid" && Date.parse(order.expires_at) > Date.now())
      return reply("paid", 200, { ...plan, expires: order.expires_at });
    if (order?.state === "pending")
      return reply(
        Date.now() - Date.parse(order.created_at) > 300000
          ? "review"
          : "pending",
        200,
        plan,
      );
    if (body.action === "status")
      return reply(order?.state === "failed" ? "failed" : "ready", 200, plan);
    if (
      body.action !== "pay" ||
      body.amount !== m.amount ||
      body.sandbox !== m.sandbox ||
      typeof body.listing !== "number"
    )
      return reply("invalid", 400);
    // Never accept an arbitrary prompt destination from the client.
    const { data: listing } = await db
      .from("listings")
      .select("phone")
      .eq("owner", user.id)
      .eq("published", true)
      .eq("id", body.listing)
      .maybeSingle();
    if (
      !listing ||
      !/^254[17]\d{8}$/.test(listing.phone) ||
      listing.phone !== body.phone
    )
      return reply("invalid", 400);
    const { data: attempt, error } = await orders()
      .insert({ owner: user.id, ...plan })
      .select("id")
      .single();
    if (error) return reply("limited", 429, plan);
    // Leave ambiguous timeouts pending for reconciliation instead of risking a second charge.
    const result = await daraja(m, { id: attempt.id, phone: listing.phone });
    if (
      String(result.ResponseCode) !== "0" ||
      !result.CheckoutRequestID ||
      !result.MerchantRequestID
    )
      return reply("review", 200, plan);
    const saved = await orders()
      .update({
        checkout: result.CheckoutRequestID,
        merchant_request: result.MerchantRequestID,
      })
      .eq("id", attempt.id)
      .eq("state", "pending");
    if (saved.error) throw saved.error;
    return reply("pending", 200, plan);
  } catch {
    return reply("unavailable", 503);
  }
}
