import type { Range, Stay } from "./stays";

export type Bounds = [south: number, west: number, north: number, east: number];
export function inArea([lat, lng]: Stay["position"], [s, w, n, e]: Bounds) {
  return lat >= s && lat <= n && lng >= w && lng <= e;
}

const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function matchesPlace(stay: Stay, query: string) {
  const text = normalize(
    [stay.area, stay.city, stay.kind, stay.name].join(" "),
  );
  return normalize(query)
    .split(" ")
    .every((word) => text.includes(word));
}

export function suggestions(items: Stay[], query: string) {
  const q = normalize(query);
  const places = new Map<
    string,
    { label: string; city: string; count: number; rank: number }
  >();
  function add(label: string, city: string) {
    const key = normalize(label);
    if (!key || !q.split(" ").every((word) => key.includes(word))) return;
    const prior = places.get(key);
    if (prior) {
      prior.count++;
      return;
    }
    const rank = !q
      ? city
        ? 1
        : 0
      : key === q
        ? 0
        : key.startsWith(q)
          ? 1
          : normalize(label.split(",")[0]).includes(q)
            ? 2
            : 3;
    places.set(key, { label, city, count: 1, rank });
  }
  for (const stay of items) {
    add(stay.city, "");
    if (stay.area && normalize(stay.area) !== normalize(stay.city))
      add(stay.area + ", " + stay.city, stay.city);
  }
  return [...places.values()]
    .sort(
      (a, b) =>
        a.rank - b.rank || b.count - a.count || a.label.localeCompare(b.label),
    )
    .slice(0, 5);
}

export function remember(ids: number[], id: number) {
  return [id, ...ids.filter((n) => n !== id)].slice(0, 12);
}

export const defaults = {
  min: "",
  max: "",
  rooms: 0,
  kind: "",
  amenities: [] as string[],
};
export type Filters = typeof defaults;
export const features = (s: Stay) =>
  s.amenities ??
  (s.photos ? [] : ["Wi-Fi", "Free parking", "Kitchen", "Workspace"]);
export const nights = ([a, b]: Range) =>
  a && b ? Math.max(0, (Date.parse(b) - Date.parse(a)) / 86400000) : 0;
export const invalidBudget = (f: Filters) =>
  Number(f.min) < 0 ||
  Number(f.max) < 0 ||
  (!!f.max && Number(f.min) > Number(f.max));
export const filterCount = (f: Filters) =>
  Number(!!(f.min || f.max)) +
  Number(!!f.kind) +
  Number(!!f.rooms) +
  f.amenities.length;

export function refine(items: Stay[], long: boolean, f: Filters, sort = "") {
  const rate = (s: Stay) => (long ? s.monthly : s.rate);
  const matches = items.filter(
    (s) =>
      (!f.kind || s.kind === f.kind) &&
      (s.bedrooms ?? Math.floor(s.guests / 2)) >= f.rooms &&
      (!f.min || rate(s) >= Number(f.min)) &&
      (!f.max || rate(s) <= Number(f.max)) &&
      f.amenities.every((a) => features(s).includes(a)),
  );
  if (sort)
    matches.sort((a, b) => (sort === "high" ? -1 : 1) * (rate(a) - rate(b)));
  return matches;
}
