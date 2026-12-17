"use client";
import { useState, useEffect, useCallback, FormEvent } from "react";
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
  ChevronRight,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Listing, signPhotos, bucket } from "@/lib/listings";
import { money } from "@/lib/stays";
import { Art } from "../art";
import { Sheet } from "../controls";
import Editor from "./editor";
import "./owner.css";

function Access({ recover, done }: { recover: boolean; done: () => void }) {
  const [mode, set] = useState(recover ? "New password" : "Sign in");
  const [busy, wait] = useState(false);
  const [note, tell] = useState("");
  function switchTo(name: string) {
    set(name);
    tell("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    tell("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const auth = createClient().auth;
    const redirectTo = location.origin + "/mylistings";
    try {
      if (mode === "New password") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        done();
      } else if (mode === "Reset password") {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: redirectTo + "?recovery=1",
        });
        if (error) throw error;
        tell("Check your email for a reset link.");
      } else if (mode === "Create account") {
        const { data, error } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (!data.session) {
          set("Sign in");
          tell("Check your email to confirm your account, then sign in.");
        }
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      tell(err instanceof Error ? err.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="access">
      <div className="ownerHero">
        <Art type="mylistings" />
        <h1>My Listings</h1>
        <p>Your stays, photos and calendars in one place.</p>
      </div>
      <form className="login" onSubmit={submit}>
        <h2>{mode}</h2>
        {mode !== "New password" && (
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              name="email"
              placeholder="you@example.com"
            />
          </label>
        )}
        {mode !== "Reset password" && (
          <label>
            Password
            <input
              type="password"
              required
              name="password"
              minLength={mode === "Sign in" ? 1 : 8}
              autoComplete={
                mode === "Sign in" ? "current-password" : "new-password"
              }
              placeholder={
                mode === "Sign in" ? "Enter password" : "At least 8 characters"
              }
            />
          </label>
        )}
        {mode === "Sign in" && (
          <button
            type="button"
            className="link"
            onClick={() => switchTo("Reset password")}
          >
            Forgot password?
          </button>
        )}
        {note && <p role="status">{note}</p>}
        <button disabled={busy} className="primary full">
          {busy
            ? "Please wait"
            : mode === "Reset password"
              ? "Send reset link"
              : mode}
          <ChevronRight />
        </button>
        {mode !== "New password" && (
          <button
            type="button"
            className="outline full"
            onClick={() =>
              switchTo(mode === "Sign in" ? "Create account" : "Sign in")
            }
          >
            {mode === "Sign in" ? "Create account" : "Back to sign in"}
          </button>
        )}
      </form>
    </div>
  );
}

function Dashboard({ user }: { user: User }) {
  const [items, set] = useState<Listing[] | null>(null);
  const [images, urls] = useState<Record<string, string>>({});
  const [edit, open] = useState<Listing | null>(null);
  const [selected, select] = useState<Listing | null>(null);
  const [confirm, ask] = useState(false);
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  const load = useCallback(async () => {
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
    return () => window.clearTimeout(timer);
  }, [load]);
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
        </div>
        {!!items?.length && add}
      </div>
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
                  {l.published ? "Published" : "Draft"}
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
          <Access
            key={String(recover)}
            recover={recover}
            done={() => {
              history.replaceState(null, "", "/mylistings");
              reset(false);
            }}
          />
        )}
      </main>
    </div>
  );
}
