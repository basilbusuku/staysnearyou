import { billing, reply } from "../server";

export async function POST(req: Request) {
  const service = billing();
  if (!service) return reply("disabled", 404);
  try {
    const id = (await req.json())?.Body?.stkCallback?.CheckoutRequestID;
    if (typeof id !== "string" || !/^[\w-]{8,120}$/.test(id))
      return reply("invalid", 400);
    await service.reconcile(id);
    return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch {
    return reply("unavailable", 503);
  }
}
