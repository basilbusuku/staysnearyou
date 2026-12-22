"use client";
import { useState, useEffect, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  ArrowUpRight,
  Plus,
  LogOut,
  ImageIcon,
  CalendarCheck,
  Ellipsis,
  House,
  BadgeCheck,
  Clock3,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Listing, signPhotos, bucket } from "@/lib/listings";
import { money } from "@/lib/stays";
import { Art } from "../art";
import { Sheet } from "../controls";
import Editor from "./editor";
import { Inbox } from "./inbox";
import "./owner.css";

import { AuthForm } from "../auth";
import { Connections } from "./connection";
import { Membership } from "./membership";

function Dashboard({ user }: { user: User }) {
  const [items, set] = useState<Listing[] | null>(null);
  const [images, urls] = useState<Record<string, string>>({});
  const [edit, open] = useState<Listing | null>(null);
  const [selected, select] = useState<Listing | null>(null);
  const [confirm, ask] = useState(false);
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  const [access, setAccess] = useState<{
    admin: boolean;
    active: boolean;
    verified: boolean;
    requested: string | null;
  }>();
  const load = useCallback(async () => {
    const result = await createClient().rpc("account_access");
    if (result.error) {
      tell("Could not check account access.");
      return;
    }
    setAccess(result.data);
    if (!result.data.active) {
      set([]);
      return;
    }
    const { data, error } = await createClient()
      .from("listings")
      .select("*")
      .eq("owner", user.id)
      .order("updated_at", { ascending: false });
    if (error) {
      tell(error.message);
      return;
    }
    set(data);
    try {
      urls(await signPhotos(data.flatMap((l) => l.photos.slice(0, 1))));
    } catch {
      tell("Could not load cover photos.");
    }
  }, [user.id]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    const refresh = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    window.addEventListener("focus", load);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(refresh);
      window.removeEventListener("focus", load);
    };
  }, [load]);
  async function requestVerification() {
    wait(true);
    tell("");
    try {
      const { error } = await createClient().rpc("request_verification");
      if (error) throw Error(error.message);
      await load();
    } catch (e) {
      tell(
        e instanceof Error ? e.message : "Check your connection and try again.",
      );
    } finally {
      wait(false);
    }
  }
  async function action(kind: "new" | "pause" | "delete") {
    wait(true);
    tell("");
    try {
      const db = createClient();
      if (kind === "new") {
        const { data, error } = await db
          .from("listings")
          .insert({ name: "" })
          .select()
          .single();
        if (error) throw error;
        open(data);
      } else if (selected) {
        const query = db.from("listings");
        const { error } = await (
          kind === "pause" ? query.update({ published: false }) : query.delete()
        )
          .eq("id", selected.id)
          .select("id")
          .single();
        if (error?.code === "P0001") throw new Error(error.message);
        if (error) throw error;
        if (kind === "delete" && selected.photos.length) {
          const { error } = await db.storage
            .from(bucket)
            .remove(selected.photos);
          if (error)
            tell(
              "Listing removed. Some private images could not be cleaned up.",
            );
        }
        select(null);
        await load();
      }
    } catch (err) {
      tell(err instanceof Error ? err.message : "Please try again.");
      select(null);
    } finally {
      wait(false);
    }
  }
  if (access && !access.active)
    return (
      <div className="empty">
        <Art type="console" />
        <h2>Hosting access suspended</h2>
      </div>
    );
  if (edit)
    return (
      <Editor
        key={edit.id}
        initial={edit}
        close={() => {
          open(null);
          void load();
        }}
      />
    );
  const add = (
    <button className="primary" disabled={busy} onClick={() => action("new")}>
      <Plus />
      New listing
    </button>
  );
  return (
    <div className="dashboard">
      <div className="line heading">
        <div>
          <h1>My Listings</h1>
          <small>{user.email}</small>
          {access?.admin && (
            <div>
              <Link href="/console" className="link">
                Console
              </Link>
            </div>
          )}
        </div>
        {!!items?.length && add}
      </div>
      {items && items.length > 0 && (
        <>
          {access && (
            <section className="ownerCheck" aria-live="polite">
              {access.verified ? (
                <BadgeCheck />
              ) : access.requested ? (
                <Clock3 />
              ) : (
                <ShieldCheck />
              )}
              <div>
                <strong>
                  {access.verified
                    ? "Verified owner"
                    : access.requested
                      ? "Verification requested"
                      : "Owner verification needed"}
                </strong>
                <small>
                  {access.verified
                    ? "Each stay needs approval before it goes live."
                    : access.requested
                      ? "We’ll review your host details. Your listing stays private until approved."
                      : items.some((l) => l.review === "pending")
                        ? "Check your host name and WhatsApp number before requesting review."
                        : "Submit a stay for review to start verification."}
                </small>
              </div>
              {!access.verified &&
                !access.requested &&
                items.some((l) => l.review === "pending") && (
                  <button
                    className="outline"
                    onClick={requestVerification}
                    disabled={busy}
                  >
                    Request verification
                  </button>
                )}
            </section>
          )}
          <Connections items={items} />
          <Inbox items={items} />
          {access?.active && access.verified && items.some(item=>item.published) &&
            <Membership key={user.id} items={items} />}
        </>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            className="link"
            onClick={() => {
              tell("");
              void load();
            }}
          >
            Retry
          </button>
        </p>
      )}
      {items === null ? (
        !error && <p>Loading listings…</p>
      ) : !items.length ? (
        <div className="empty">
          <Art type="mylistings" />
          <h2>List your first stay</h2>
          {add}
        </div>
      ) : (
        <div className="ownerGrid">
          {items.map((l) => (
            <article key={l.id}>
              <button className="cover" onClick={() => open(l)}>
                {images[l.photos[0]] ? (
                  <Image
                    src={images[l.photos[0]]}
                    alt={l.name}
                    fill
                    unoptimized
                  />
                ) : (
                  <ImageIcon />
                )}
                <span className="badge">
                  {
                    {
                      approved: "Published",
                      pending: "In review",
                      rejected: "Changes requested",
                      draft: "Draft",
                    }[l.review]
                  }
                </span>
              </button>
              <div className="line">
                <button onClick={() => open(l)}>
                  <h3>{l.name || "Untitled stay"}</h3>
                </button>
                <button
                  className="round"
                  aria-label="Manage listing"
                  onClick={() => {
                    ask(false);
                    select(l);
                  }}
                >
                  <Ellipsis />
                </button>
              </div>
              <p>
                {[
                  l.area,
                  l.city,
                  l.rate
                    ? money(l.rate) + " / night"
                    : l.monthly
                      ? money(l.monthly) + " / month"
                      : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {l.review_note && <p className="reviewNote">{l.review_note}</p>}
              {l.feed && (
                <small className="row">
                  <CalendarCheck size={15} />
                  {l.sync_error
                    ? "Calendar needs attention"
                    : l.synced_at
                      ? "Synced " +
                        new Date(l.synced_at).toLocaleString("en-KE")
                      : "Waiting for sync"}
                </small>
              )}
            </article>
          ))}
        </div>
      )}
      {selected && (
        <Sheet
          title={selected.name || "Untitled stay"}
          close={() => select(null)}
        >
          <div className="choices">
            {confirm ? (
              <>
                <p>Delete this listing and its photos permanently?</p>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() => action("delete")}
                >
                  Delete permanently
                </button>
                <button onClick={() => ask(false)}>Cancel</button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    open(selected);
                    select(null);
                  }}
                >
                  Edit listing
                </button>
                {selected.published && (
                  <>
                    <a className="outline" href={"/#stay/" + selected.id}>
                      View listing <ArrowUpRight />
                    </a>
                    <button disabled={busy} onClick={() => action("pause")}>
                      Unpublish
                    </button>
                  </>
                )}
                <button className="danger" onClick={() => ask(true)}>
                  Delete listing
                </button>
              </>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}

export default function Owners() {
  const [user, set] = useState<User | null | undefined>(undefined);
  const [recover, reset] = useState(false);
  const [error, tell] = useState("");
  useEffect(() => {
    const auth = createClient().auth;
    const { data } = auth.onAuthStateChange((event, session) => {
      if (
        event === "PASSWORD_RECOVERY" ||
        (session && new URLSearchParams(location.search).has("recovery"))
      )
        reset(true);
      if (event === "SIGNED_OUT") reset(false);
      set(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <div className="owners">
      <div className="wrap line ownerTop">
        <Link className="row" href="/">
          <ArrowLeft size={17} />
          <House color="var(--accent)" />
          StaysNearYou
        </Link>
        {user && (
          <button
            className="outline"
            onClick={async () => {
              const { error } = await createClient().auth.signOut({
                scope: "local",
              });
              if (error) tell(error.message);
            }}
          >
            <LogOut />
            Sign out
          </button>
        )}
      </div>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        {user === undefined ? (
          <div className="empty">
            <Art type="mylistings" />
            Opening My Listings…
          </div>
        ) : user && !recover ? (
          <Dashboard key={user.id} user={user} />
        ) : (
          <div className="access">
            <div className="ownerHero">
              <Art type="mylistings" />
              <h1>My Listings</h1>
              <p>Manage your stays, enquiries and calendars.</p>
            </div>
            <div className="login">
              <AuthForm
                owner
                key={String(recover)}
                recover={recover}
                done={() => {
                  history.replaceState(null, "", "/mylistings");
                  reset(false);
                }}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
