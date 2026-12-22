import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Listing } from "@/lib/listings";

type Plan = {
  state: string;
  amount?: number;
  sandbox?: boolean;
  expires?: string;
};
async function request(body: object): Promise<Plan> {
  try {
    const { data } = await createClient().auth.getSession();
    if (!data.session) throw Error();
    const response = await fetch("/api/membership", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + data.session.access_token,
      },
      body: JSON.stringify(body),
    });
    return await response.json();
  } catch {
    return { state: "unavailable" };
  }
}

export function Membership({ items }: { items: Listing[] }) {
  const [plan, setPlan] = useState<Plan>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const [selected, select] = useState(0);
  const homes = items.filter((item) => item.published);
  const home = homes.find((item) => item.id === selected) ?? homes[0];
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      const next = await request({ action: "status" });
      if (!active) return;
      setPlan(next);
      if (next.state === "pending") timer = setTimeout(check, 12000);
    }
    if (plan.state === "loading" || plan.state === "pending")
      timer = setTimeout(check, plan.state === "pending" ? 12000 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [plan.state]);
  if (!home || plan.state === "loading") return null;
  const canPay = plan.amount && ["ready", "failed"].includes(plan.state);
  const price = plan.amount?.toLocaleString("en-KE");
  return (
    <section className="featurePlan">
      <div>
        <span>
          <Sparkles size={16} />{" "}
          {plan.sandbox ? "Sandbox · Test only" : "Owner membership"}
        </span>
        <h2>Featured stays</h2>
        <p>
          Show your published homes in the sponsored collection for 30 days.
          Renew manually.
        </p>
      </div>
      <div aria-live="polite">
        {canPay ? (
          <>
            <strong>KSh {price} / 30 days</strong>
            {plan.state === "failed" && (
              <p>Payment unsuccessful. Wait two minutes before retrying.</p>
            )}
            <label>
              M-PESA prompt to
              <select
                disabled={busy}
                value={home.id}
                onChange={(e) => select(Number(e.target.value))}
              >
                {homes.map((l) => (
                  <option key={l.id} value={l.id}>
                    +{l.phone} · {l.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setPlan(
                  await request({
                    action: "pay",
                    amount: plan.amount,
                    sandbox: plan.sandbox,
                    listing: home.id,
                    phone: home.phone,
                  }),
                );
                setBusy(false);
              }}
            >
              {busy
                ? "Requesting…"
                : plan.sandbox
                  ? "Send test prompt"
                  : "Pay KSh " + price + " via M-PESA"}
            </button>
          </>
        ) : plan.state === "paid" && plan.expires ? (
          <strong>
            {plan.sandbox
              ? "Test complete"
              : "Active until " +
                new Date(plan.expires).toLocaleDateString("en-KE", {
                  dateStyle: "medium",
                })}
          </strong>
        ) : plan.state === "disabled" ? (
          <strong>Coming soon · Standard listings are free</strong>
        ) : plan.state === "pending" ? (
          <p>
            Check your phone. Enter your PIN only in the M-PESA prompt. Waiting
            for confirmation…
          </p>
        ) : (
          <>
            <p>
              {plan.state === "limited"
                ? "Request limit reached. Try later."
                : plan.state === "review"
                  ? "Payment needs review. Do not pay again."
                  : "Could not verify payment status."}
            </p>
            <button
              className="link"
              onClick={() => setPlan({ state: "loading" })}
            >
              Check status
            </button>
          </>
        )}
      </div>
    </section>
  );
}
