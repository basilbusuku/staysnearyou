// Resend signs the original payload with Svix. Never parse or log unsigned mail.
export async function validResendSignature(
  headers: Headers,
  raw: string,
  secret: string,
  now = Date.now(),
) {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !timestamp || !/^\d+$/.test(timestamp) ||
      Math.abs(now / 1000 - Number(timestamp)) > 300 ||
      !signatures || !secret.startsWith("whsec_")) return false;
  const decode = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  try {
    const key = await crypto.subtle.importKey(
      "raw", decode(secret.slice(6)), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
    );
    const signed = new TextEncoder().encode(id + "." + timestamp + "." + raw);
    for (const signature of signatures.split(" ")) {
      if (!signature.startsWith("v1,")) continue;
      if (await crypto.subtle.verify("HMAC", key, decode(signature.slice(3)), signed)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

const statuses = new Map([
  ["email.delivered", "delivered"],
  ["email.bounced", "bounced"],
  ["email.failed", "failed"],
  ["email.complained", "complained"],
  ["email.suppressed", "suppressed"],
]);

export function emailReceipt(event: { type?: string; data?: { email_id?: string } }) {
  const delivery = statuses.get(event?.type ?? "");
  const id = event?.data?.email_id;
  if (!delivery || typeof id !== "string" || !id) return null;
  return { id, delivery };
}
