import type { Stay } from "./stays";

export const offlineKey = "sny-offline-places-v1";
export const ttl = 24 * 60 * 60 * 1000;

export function snapshot(items: Stay[], now: number) {
  return {
    expires: now + ttl,
    items: items.slice(0, 6).map(({ id, name, area, city, kind, guests, rate, monthly }) =>
      ({ id, name, area, city, kind, guests, rate, monthly })),
  };
}

export function forgetOffline() {
  try {
    sessionStorage.removeItem(offlineKey);
  } catch { /* Storage can be disabled in private browsing. */ }
}
