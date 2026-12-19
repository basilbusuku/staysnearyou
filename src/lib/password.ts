export const minimumPasswordLength = 12;

export function passwordCheckIssue(
  secure = globalThis.isSecureContext,
  subtle = globalThis.crypto?.subtle,
) {
  if (secure === false)
    return "Open the site over HTTPS to create or change a password. On the host laptop, use localhost.";
  if (!subtle?.digest)
    return "Open this page in an updated browser to check your password.";
  return "";
}

// The range API uses SHA-1 as a lookup key only. Compare the suffix locally.
export async function checkNewPassword(password: string, request = fetch) {
  const issue = passwordCheckIssue();
  if (issue) throw new Error(issue);
  if (Array.from(password).length < minimumPasswordLength)
    throw new Error("Use at least 12 characters.");
  let found: boolean;
  try {
    const digest = await crypto.subtle.digest(
      "SHA-1",
      new TextEncoder().encode(password),
    );
    const hex = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase();
    const response = await request(
      "https://api.pwnedpasswords.com/range/" + hex.slice(0, 5),
      {
        headers: { "Add-Padding": "true" },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) throw new Error();
    const rows = (await response.text()).trim().split(/\r?\n/);
    if (!rows.every((row) => /^[0-9A-F]{35}:\d+$/i.test(row)))
      throw new Error();
    found = rows.some((row) => {
      const [suffix, count] = row.split(":");
      return Number(count) > 0 && suffix.toUpperCase() === hex.slice(5);
    });
  } catch {
    throw new Error(
      "Password check unavailable. Check your connection and try again.",
    );
  }
  if (found)
    throw new Error(
      "This password appeared in a data breach. Choose a different password.",
    );
}
