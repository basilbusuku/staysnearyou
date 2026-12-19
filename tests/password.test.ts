import { test } from "node:test";
import { equal, rejects } from "node:assert/strict";
import { createHash } from "node:crypto";
import { checkNewPassword, passwordCheckIssue } from "../src/lib/password";

test("HTTP previews and missing Web Crypto give specific guidance", () => {
  equal(passwordCheckIssue(false).includes("HTTPS"), true);
  equal(passwordCheckIssue(true, {} as SubtleCrypto).includes("browser"), true);
  equal(passwordCheckIssue(true, crypto.subtle), "");
});

const fixture = "synthetic password for testing";
const hash = createHash("sha1").update(fixture).digest("hex").toUpperCase();

test("short passwords fail before network access", async () => {
  let called = false;
  await rejects(
    checkNewPassword("short", async () => {
      called = true;
      return new Response();
    }),
    /12 characters/,
  );
  equal(called, false);
});

test("padded range lookup sends only five hash characters and ignores zero counts", async () => {
  const lookup =
    (hits: number): typeof fetch =>
    async (input, init) => {
      equal(input, "https://api.pwnedpasswords.com/range/" + hash.slice(0, 5));
      equal(init?.body, undefined);
      equal(init?.credentials, "omit");
      equal(init?.referrerPolicy, "no-referrer");
      equal(new Headers(init?.headers).get("Add-Padding"), "true");
      return new Response(
        "A".repeat(35) + ":123\r\n" + hash.slice(5) + ":" + hits,
      );
    };
  await checkNewPassword(fixture, lookup(0));
  await rejects(checkNewPassword(fixture, lookup(2)), /data breach/);
});

test("an outage or malformed password range cannot silently pass", async () => {
  for (const response of [
    new Response("", { status: 503 }),
    new Response("invalid"),
  ])
    await rejects(
      checkNewPassword(fixture, async () => response),
      /try again/,
    );
});
