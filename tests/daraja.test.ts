import test from "node:test";
import { equal, match, ok } from "node:assert/strict";
import { daraja, merchant, outcome } from "../src/lib/daraja";

const env = {
  MPESA_KEY: "test",
  MPESA_SECRET: "fake",
  MPESA_PASSKEY: "test",
  MPESA_SHORTCODE: "123456",
  MPESA_TILL: "654321",
  FEATURED_KES: "999",
  MPESA_ORIGIN: "https://example.test",
  MPESA_MODE: "production",
};

test("billing fails closed for missing settings, invalid prices or untrusted callback origins", () => {
  for (const override of [
    { MPESA_MODE: "live" },
    { MPESA_PASSKEY: "" },
    { FEATURED_KES: "-1" },
    { FEATURED_KES: "1.3" },
    { MPESA_ORIGIN: "http://example.test" },
    { MPESA_ORIGIN: "https://a.test/path" },
  ])
    equal(merchant({ ...env, ...override }), null);
});

test("only matching provider confirmation settles the checkout", () => {
  const valid = {
    ResponseCode: "0",
    MerchantRequestID: "merchant",
    CheckoutRequestID: "checkout",
    ResultCode: 0,
  };
  equal(outcome(valid, "checkout", "merchant"), "paid");
  equal(outcome(valid, "other", "merchant"), "pending");
  equal(outcome(valid, "checkout", "other"), "pending");
  equal(
    outcome({ ...valid, ResultCode: null }, "checkout", "merchant"),
    "pending",
  );
  equal(
    outcome({ ...valid, ResultCode: 1032 }, "checkout", "merchant"),
    "failed",
  );
  equal(
    outcome({ Body: { stkCallback: valid } }, "checkout", "merchant"),
    "pending",
  );
});

test("mocked STK uses the merchant till, server price and HTTPS callback", async (t) => {
  const m = merchant(env);
  ok(m);
  const urls: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      urls.push(url);
      if (url.includes("oauth"))
        return Response.json({ access_token: "example" });
      const body = JSON.parse(String(options.body));
      if (body.CheckoutRequestID) {
        equal(body.CheckoutRequestID, "known");
        equal(body.PhoneNumber, undefined);
      } else {
        equal(body.TransactionType, "CustomerBuyGoodsOnline");
        equal(body.PartyB, env.MPESA_TILL);
        equal(body.Amount, 999);
        equal(body.CallBackURL, "https://example.test/api/membership/callback");
        match(body.Timestamp, /^\d{14}$/);
      }
      return Response.json({ ResponseCode: "0" });
    },
  );
  await daraja(m, { id: "abcdefgh", phone: "254700000000" });
  await daraja({ ...m, sandbox: true }, { checkout: "known" });
  equal(urls[1], "https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest");
  equal(urls[3], "https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query");
});
