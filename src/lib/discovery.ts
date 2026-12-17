import type { Range, Stay } from "./stays";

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
