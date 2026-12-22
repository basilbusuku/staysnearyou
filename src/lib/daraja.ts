// Server-only transport. Configuration comes from the deployment, never a checkout form.
export type Merchant = {
  key: string;
  secret: string;
  passkey: string;
  shortcode: string;
  till: string;
  amount: number;
  origin: string;
  sandbox: boolean;
};

export function merchant(
  env: Record<string, string | undefined>,
): Merchant | null {
  const {
    MPESA_KEY: key,
    MPESA_SECRET: secret,
    MPESA_PASSKEY: passkey,
    MPESA_SHORTCODE: shortcode,
    MPESA_TILL: till,
    MPESA_ORIGIN: origin,
    MPESA_MODE: mode,
    FEATURED_KES: price,
  } = env;
  if (
    !key ||
    !secret ||
    !passkey ||
    !shortcode ||
    !till ||
    !origin ||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    !/^\d{5,10}$/.test(shortcode) ||
    !/^\d{5,10}$/.test(till) ||
    !price ||
    !/^[1-9]\d{0,4}$/.test(price) ||
    (mode !== "sandbox" && mode !== "production")
  )
    return null;
  return {
    key,
    secret,
    passkey,
    shortcode,
    till,
    origin,
    amount: Number(price),
    sandbox: mode === "sandbox",
  };
}

export async function daraja(
  m: Merchant,
  request: { phone: string; id: string } | { checkout: string },
) {
  const base = m.sandbox
    ? "https://sandbox.safaricom.co.ke"
    : "https://api.safaricom.co.ke";
  const encode = (s: string) => Buffer.from(s).toString("base64");
  const options = {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  } as const;
  const auth = await fetch(
    base + "/oauth/v1/generate?grant_type=client_credentials",
    {
      ...options,
      headers: { Authorization: "Basic " + encode(m.key + ":" + m.secret) },
    },
  );
  if (!auth.ok) throw Error("Merchant authentication unavailable");
  const token = (await auth.json()).access_token;
  if (!token) throw Error("Missing merchant token");
  const Timestamp = new Date(Date.now() + 3 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/\D/g, "");
  const common = {
    BusinessShortCode: m.shortcode,
    Timestamp,
    Password: encode(m.shortcode + m.passkey + Timestamp),
  };
  const query = "checkout" in request;
  const payload = query
    ? { CheckoutRequestID: request.checkout }
    : {
        TransactionType: m.sandbox
          ? "CustomerPayBillOnline"
          : "CustomerBuyGoodsOnline",
        Amount: m.amount,
        PartyA: request.phone,
        PhoneNumber: request.phone,
        PartyB: m.till,
        AccountReference: "SNY" + request.id.slice(0, 8),
        CallBackURL: m.origin + "/api/membership/callback",
        TransactionDesc: "Featured stays",
      };
  const response = await fetch(
    base +
      (query
        ? "/mpesa/stkpushquery/v1/query"
        : "/mpesa/stkpush/v1/processrequest"),
    {
      ...options,
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...common, ...payload }),
    },
  );
  if (!response.ok) throw Error("Daraja unavailable");
  return await response.json();
}

export function outcome(
  data: Record<string, unknown>,
  checkout: string,
  merchantRequest: string,
) {
  if (
    !checkout ||
    !merchantRequest ||
    data.CheckoutRequestID !== checkout ||
    data.MerchantRequestID !== merchantRequest ||
    String(data.ResponseCode) !== "0"
  )
    return "pending";
  if (String(data.ResultCode) === "0") return "paid";
  return ["1", "1032", "1037", "2001"].includes(String(data.ResultCode))
    ? "failed"
    : "pending";
}
