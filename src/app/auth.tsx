"use client";

import { useState, useEffect, useId, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Eye,
  EyeOff,
  ArrowRight,
  MailCheck,
  LogOut,
  ShieldCheck,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { forgetOffline } from "@/lib/offline";
import {
  checkNewPassword,
  minimumPasswordLength,
  passwordCheckIssue,
} from "@/lib/password";

export function useAccount() {
  const [user, set] = useState<User | null>();
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") forgetOffline();
      set(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

export function AuthForm({
  staff = false,
  owner = false,
  recover = false,
  done,
}: {
  owner?: boolean;
  staff?: boolean;
  recover?: boolean;
  done: () => void;
}) {
  const [mode, set] = useState(recover ? "New password" : "Sign in");
  const [busy, wait] = useState(false);
  const [visible, reveal] = useState(false);
  const [error, warn] = useState("");
  const [note, tell] = useState("");
  const issue = passwordCheckIssue();
  const passwordId = useId();
  const creating = mode === "Create account" || mode === "New password";
  function switchTo(next: string) {
    set(next);
    warn("");
    tell("");
    reveal(false);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (creating && issue)) return;
    reveal(false);
    const values = new FormData(e.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");
    const auth = createClient().auth;
    const redirect = location.origin + (owner ? "/mylistings" : "/");
    wait(true);
    warn("");
    try {
      if (creating) await checkNewPassword(password);
      if (mode === "New password") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
      } else if (mode === "Reset password") {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: redirect + "?recovery=1",
        });
        if (error) throw error;
        tell(
          "If you have an account, a password reset link is on its way to " +
            email +
            ".",
        );
        return;
      } else if (mode === "Create account") {
        const { error, data } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirect },
        });
        if (error) throw error;
        if (!data.session) {
          tell(
            "Open the confirmation link sent to " +
              email +
              " to finish signing up.",
          );
          return;
        }
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      done();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  if (note)
    return (
      <div className="authNote" role="status">
        <MailCheck />
        <h2>Check your email</h2>
        <p>{note}</p>
        <button className="outline full" onClick={() => switchTo("Sign in")}>
          Back to sign in
        </button>
      </div>
    );
  return (
    <form
      className="authForm"
      onSubmit={submit}
      onInput={() => warn("")}
      aria-busy={busy}
    >
      {staff && mode === "Sign in" ? (
        <h3>Admin sign in</h3>
      ) : ["Sign in", "Create account"].includes(mode) ? (
        <div className="authTabs">
          {["Sign in", "Create account"].map((name) => (
            <button
              type="button"
              aria-pressed={name === mode}
              key={name}
              onClick={() => switchTo(name)}
              disabled={busy}
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <h3>{mode}</h3>
      )}
      {creating && issue ? (
        <div className="authHint" role="status">
          <ShieldCheck size={20} />
          <div>
            <b>Secure connection required</b>
            <p>{issue}</p>
          </div>
        </div>
      ) : (
        <>
          {mode !== "New password" && (
            <label>
              Email
              <input
                autoComplete="email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
              />
            </label>
          )}
          {mode !== "Reset password" && (
            <div>
              <label htmlFor={passwordId}>Password</label>
              <span className="passwordBox">
                <input
                  key={mode}
                  id={passwordId}
                  aria-describedby={creating ? passwordId + "-hint" : undefined}
                  name="password"
                  type={visible ? "text" : "password"}
                  minLength={mode === "Sign in" ? 1 : minimumPasswordLength}
                  required
                  autoComplete={
                    mode === "Sign in" ? "current-password" : "new-password"
                  }
                  placeholder={
                    mode === "Sign in"
                      ? "Enter password"
                      : "At least 12 characters"
                  }
                />
                <button
                  type="button"
                  onClick={() => reveal(!visible)}
                  aria-label={visible ? "Hide password" : "Show password"}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </div>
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
          {creating && (
            <small id={passwordId + "-hint"} className="authSafety">
              <ShieldCheck size={17} /> Use 12 or more characters. We check for
              leaked passwords.
            </small>
          )}
          {error && (
            <p role="alert">
              <CircleAlert size={18} />
              {error}
            </p>
          )}
          <button type="submit" className="primary full" disabled={busy}>
            {busy
              ? "Please wait"
              : mode === "Reset password"
                ? "Send reset link"
                : mode === "New password"
                  ? "Save password"
                  : mode}
            {busy ? <LoaderCircle className="checking" /> : <ArrowRight />}
          </button>
          {mode === "Reset password" && (
            <button
              type="button"
              className="outline full"
              onClick={() => switchTo("Sign in")}
            >
              Back to sign in
            </button>
          )}
        </>
      )}
    </form>
  );
}

export function SignOut({ done }: { done: () => void }) {
  const [error, tell] = useState("");
  return (
    <>
      <button
        className="outline"
        onClick={async () => {
          const { error } = await createClient().auth.signOut({
            scope: "local",
          });
          if (error) tell(error.message);
          else done();
        }}
      >
        <LogOut />
        Sign out
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
