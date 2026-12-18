"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  RefreshCw,
  Users,
  House,
  BadgeCheck,
  MessagesSquare,
  Search,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/stays";
import { signPhotos } from "@/lib/listings";
import { Art } from "../art";
import { AuthForm, SignOut, useAccount } from "../auth";
import { Sheet } from "../controls";
import "../mylistings/owner.css";
import "./console.css";

const sections = {
  listings: {
    label: "Listings",
    metric: "Awaiting review",
    icon: House,
    statuses: ["pending", "approved", "rejected", "draft"],
  },
  owners: {
    label: "Owners",
    metric: "Owners",
    icon: BadgeCheck,
    statuses: ["requested", "unverified", "verified", "suspended"],
  },
  users: {
    label: "Users",
    metric: "Users",
    icon: Users,
    statuses: ["active", "suspended"],
  },
  enquiries: {
    label: "Enquiries",
    metric: "Open enquiries",
    icon: MessagesSquare,
    statuses: ["pending", "confirmed", "declined", "cancelled"],
  },
};
type Area = keyof typeof sections;
const areas = Object.keys(sections) as Area[];
type Entry = {
  id: string;
  title: string;
  subtitle: string;
  created: string;
  status: string;
  info: {
    verified: boolean;
    requested: string | null;
    suspended: boolean;
    confirmed: boolean;
    staff: boolean;
    count: number;
    last: string;
    phones: string;
    host: string;
    area: string;
    kind: string;
    phone: string;
    description: string;
    rules: string;
    amenities: string[];
    photos: string[];
    guests: number;
    beds: number;
    bedrooms: number;
    baths: number;
    rate: number;
    monthly: number;
    note: string;
    arrival: string;
    departure: string;
    message: string;
    city: string;
    listing: number;
  };
};
type Response = {
  rows: Entry[];
  total: number;
  counts: Record<Area | "requests", number>;
};
const units = (n: number, unit: string) =>
  n + " " + unit + (n === 1 ? "" : "s");
const actions = {
  approve: "Approve listing",
  reject: "Reject listing",
  verify: "Verify owner",
  unverify: "Revoke verification",
  suspend: "Suspend access",
  restore: "Restore access",
};
type Action = keyof typeof actions;
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const label = (s: string) => s[0].toUpperCase() + s.slice(1);
function Badge({ status }: { status: string }) {
  return (
    <span className="cBadge" data-value={status}>
      {label(status)}
    </span>
  );
}
function Review({
  entry: r,
  area,
  close,
  done,
}: {
  entry: Entry;
  area: Area;
  close: () => void;
  done: (message: string) => void;
}) {
  const [op, choose] = useState<Action>();
  const [reason, describe] = useState("");
  const [error, tell] = useState("");
  const [busy, wait] = useState(false);
  const [urls, images] = useState<Record<string, string>>({});
  const i = r.info;
  useEffect(() => {
    if (!i.photos?.length) return;
    let active = true;
    signPhotos(i.photos)
      .then((data) => {
        if (active) images(data);
      })
      .catch(() => {
        if (active) tell("Photos unavailable. Reopen to retry.");
      });
    return () => {
      active = false;
    };
  }, [i.photos]);
  const needsReason = op === "reject" || op === "suspend" || op === "unverify";
  async function confirm() {
    if (!op || busy) return;
    wait(true);
    tell("");
    try {
      const { error } = await createClient().rpc("moderate", {
        op,
        target: r.id,
        reason: reason.trim(),
        version_at: r.created,
      });
      if (error) {
        tell(error.message);
        return;
      }
      done(
        {
          approve: "Listing published",
          reject: "Listing rejected",
          verify: "Owner verified",
          unverify: "Verification revoked",
          suspend: "Access suspended",
          restore: "Access restored",
        }[op],
      );
    } catch {
      tell("Check your connection and refresh before trying again.");
    } finally {
      wait(false);
    }
  }
  const action = (a: Action, disabled = false) => (
    <button
      className={
        (["reject", "unverify", "suspend"].includes(a)
          ? "outline"
          : "primary") + " full"
      }
      disabled={disabled}
      onClick={() => {
        choose(a);
        describe("");
        tell("");
      }}
    >
      {actions[a]}
    </button>
  );
  return (
    <Sheet
      title={op ? actions[op] : sections[area].label}
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="cDetail">
        <Badge status={r.status} />
        <h3>{r.title}</h3>
        <small>{r.subtitle}</small>
        {op ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void confirm();
            }}
          >
            <p>
              {
                {
                  approve: "This stay will become public and accept enquiries.",
                  reject:
                    "The listing will stay off the public site. The owner will see your reason in My Listings.",
                  verify:
                    "Confirm you’ve checked this owner’s identity and authority to list the property.",
                  unverify:
                    "All published stays will be taken offline for review.",
                  suspend:
                    "Blocks hosting and signed-in enquiries. Published stays will be taken offline. Existing bookings remain on record.",
                  restore:
                    "Hosting access will resume. Listings still need approval.",
                }[op]
              }
            </p>
            {needsReason && (
              <label>
                {op === "reject" ? "Feedback for the owner" : "Internal reason"}
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  value={reason}
                  onChange={(e) => describe(e.target.value)}
                />
              </label>
            )}
            <div className="line">
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => {
                  choose(undefined);
                  tell("");
                }}
              >
                Back
              </button>
              <button
                disabled={busy || (needsReason && !reason.trim())}
                className="primary"
              >
                {busy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </form>
        ) : area === "listings" ? (
          <>
            {!!i.photos.length && (
              <div className="cPhotos">
                {i.photos.map((p, n) =>
                  urls[p] ? (
                    <a key={p} href={urls[p]} target="_blank" rel="noreferrer">
                      <Image
                        unoptimized
                        src={urls[p]}
                        width={216}
                        height={144}
                        alt={"Property photo " + (n + 1)}
                      />
                    </a>
                  ) : (
                    <small key={p}>Loading photo…</small>
                  ),
                )}
              </div>
            )}
            <p>
              {i.host || "Host name pending"} {i.phone && " · +" + i.phone}
              <br />
              {i.suspended
                ? "Suspended"
                : i.verified
                  ? "Verified owner"
                  : "Owner verification pending"}
            </p>
            <p>
              {i.kind} · {i.area}
              <br />
              {units(i.guests, "guest")} · {units(i.bedrooms, "bedroom")} ·{" "}
              {units(i.beds, "bed")} · {units(i.baths, "bath")}
            </p>
            <strong>
              {[
                i.rate && money(i.rate) + " / night",
                i.monthly && money(i.monthly) + " / month",
              ]
                .filter(Boolean)
                .join(" · ")}
            </strong>
            <p>{i.description}</p>
            <p>{i.amenities.join(" · ")}</p>
            {i.rules && (
              <p>
                <b>House rules</b>
                <br />
                {i.rules}
              </p>
            )}
            {i.note && <p className="reviewNote">{i.note}</p>}
            {r.status === "pending" &&
              action(
                "approve",
                !i.verified || i.suspended || i.photos.some((p) => !urls[p]),
              )}
            {["pending", "approved"].includes(r.status) && action("reject")}
            {r.status === "draft" && <small>Awaiting owner submission</small>}
          </>
        ) : area === "enquiries" ? (
          <>
            <p>
              {i.city} · Listing #{i.listing}
            </p>
            <p className="row">
              <CalendarDays size={18} />
              {date(i.arrival)} to {date(i.departure)}
            </p>
            <p>{i.message}</p>
            <small>Received {date(r.created)}</small>
          </>
        ) : (
          <>
            <p>
              {i.confirmed ? "Email confirmed" : "Email unconfirmed"} ·{" "}
              {i.staff ? "Admin" : i.count ? "Owner" : "Guest"}
            </p>
            <p>
              Joined {date(r.created)}
              <br />
              Last sign-in {i.last ? date(i.last) : "Never"}
            </p>
            {i.requested && <p>Verification requested {date(i.requested)}</p>}
            {!!i.count && (
              <p>
                {i.count} {i.count === 1 ? "listing" : "listings"} ·{" "}
                {i.verified ? "Verified" : "Unverified"}
                {i.phones && (
                  <>
                    <br />
                    {i.phones}
                  </>
                )}
              </p>
            )}
            {area === "owners" &&
              r.status !== "suspended" &&
              action(i.verified ? "unverify" : "verify", !i.confirmed)}
            {!i.staff &&
              action(r.status === "suspended" ? "restore" : "suspend")}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </Sheet>
  );
}
function Dashboard() {
  const [area, section] = useState<Area>("listings");
  const [term, search] = useState("");
  const [filter, status] = useState("");
  const [page, go] = useState(0);
  const [cycle, reload] = useState(0);
  const [selected, select] = useState<Entry>();
  const [result, set] = useState<Response>();
  const [error, tell] = useState("");
  const [notice, notify] = useState("");
  const refresh = () => reload((n) => n + 1);
  useEffect(() => {
    let active = true;
    async function fetchRows() {
      const { data, error } = await createClient().rpc("console_rows", {
        section: area,
        term,
        filter_by: filter,
        page_num: page,
      });
      if (!active) return;
      if (error) {
        set(undefined);
        select(undefined);
        tell(
          error.code === "42501"
            ? "restricted"
            : "Couldn’t refresh the Console.",
        );
        return;
      }
      tell("");
      set(data);
    }
    const timer = setTimeout(fetchRows, term ? 260 : 0);
    const interval = setInterval(fetchRows, 30000);
    window.addEventListener("focus", fetchRows);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", fetchRows);
    };
  }, [area, term, filter, page, cycle]);
  function change(next: Area, q = "", f = "", p = 0) {
    section(next);
    search(q);
    status(f);
    go(p);
    select(undefined);
    notify("");
    set((old) => (old ? { ...old, rows: [], total: -1 } : undefined));
    refresh();
  }
  if (error === "restricted")
    return (
      <div className="empty">
        <Art type="console" />
        <h1>Admin access required</h1>
        <Link className="outline" href="/mylistings">
          My Listings
        </Link>
      </div>
    );
  const Icon = sections[area].icon;
  return (
    <div className="cBoard">
      <div className="line">
        <h1>Console</h1>
        <button
          className="round"
          aria-label="Refresh Console"
          onClick={refresh}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <div className="cMetrics">
        {areas.map((k) => {
          const { icon: Glyph, metric } = sections[k];
          return (
            <button
              key={k}
              aria-pressed={area === k}
              onClick={() =>
                change(
                  k,
                  "",
                  k === "listings" || k === "enquiries" ? "pending" : "",
                )
              }
            >
              <span>
                <Glyph size={19} />
                {metric}
              </span>
              <b>{result?.counts[k] ?? "…"}</b>
            </button>
          );
        })}
      </div>
      <div className="cTabs">
        {areas.map((k) => (
          <button key={k} aria-pressed={area === k} onClick={() => change(k)}>
            {sections[k].label}
            {k === "owners" && !!result?.counts.requests && (
              <span className="cCount" title="Verification requests">
                {result.counts.requests}
              </span>
            )}
          </button>
        ))}
      </div>
      {area === "owners" &&
        !!result?.counts.requests &&
        filter !== "requested" && (
          <button
            className="link cRequests"
            onClick={() => change("owners", "", "requested")}
          >
            Review {units(result.counts.requests, "verification request")}
          </button>
        )}
      <div className="cTools">
        <label>
          <Search size={18} />
          <input
            aria-label={"Search " + area}
            type="search"
            placeholder={"Search " + area}
            value={term}
            onChange={(e) => change(area, e.target.value, filter)}
          />
        </label>
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => change(area, term, e.target.value)}
        >
          <option value="">All statuses</option>
          {sections[area].statuses.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
      </div>
      {notice && (
        <p role="status" className="cDone">
          <ShieldCheck size={18} />
          {notice}
        </p>
      )}
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="link" onClick={refresh}>
            Retry
          </button>
        </p>
      ) : !result || result.total < 0 ? (
        <p role="status">Loading {area}…</p>
      ) : !result.rows.length ? (
        <div className="empty">
          <Art type={area === "enquiries" ? "trips" : "console"} />
          <h2>{term || filter ? "No matches" : "No " + area + " yet"}</h2>
          {(term || filter || page > 0) && (
            <button className="outline" onClick={() => change(area)}>
              Show all {area}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="cList">
            {result.rows.map((r) => (
              <button key={r.id} onClick={() => select(r)} className="cRow">
                <span className="cSymbol">
                  <Icon size={20} />
                </span>
                <span className="cName">
                  <strong>{r.title || "Account"}</strong>
                  <small>
                    {r.subtitle}
                    {area === "enquiries"
                      ? " · " + r.info.guests + " guests"
                      : ""}
                  </small>
                </span>
                <small className="cDate">{date(r.created)}</small>
                <Badge status={r.status} />
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
          <div className="line cPager">
            <small>
              {page * 20 + 1} to {page * 20 + result.rows.length} of{" "}
              {result.total}
            </small>
            <div className="row">
              <button
                aria-label="Previous page"
                className="round"
                disabled={!page}
                onClick={() => change(area, term, filter, page - 1)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next page"
                className="round"
                disabled={(page + 1) * 20 >= result.total}
                onClick={() => change(area, term, filter, page + 1)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </>
      )}
      {selected && (
        <Review
          entry={selected}
          area={area}
          close={() => select(undefined)}
          done={(msg) => {
            select(undefined);
            notify(msg);
            refresh();
          }}
        />
      )}
    </div>
  );
}
export default function ConsolePage() {
  const user = useAccount();
  return (
    <div className="owners consolePage">
      <div className="wrap line ownerTop">
        <Link className="row" href="/">
          <ArrowLeft size={17} />
          <House size={22} />
          StaysNearYou
        </Link>
        {user && <SignOut done={() => {}} />}
      </div>
      <main className="wrap">
        {user === undefined ? (
          <div className="empty">
            <Art type="console" />
            Opening Console…
          </div>
        ) : user ? (
          <Dashboard key={user.id} />
        ) : (
          <div className="access">
            <div className="ownerHero">
              <Art type="console" />
              <h1>Console</h1>
              <p>Review listings, manage accounts and track enquiries.</p>
            </div>
            <div className="login">
              <AuthForm staff owner done={() => {}} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
