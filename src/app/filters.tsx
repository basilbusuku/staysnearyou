import { useState } from "react";
import {
  Check,
  SlidersHorizontal,
  ArrowUpDown,
  Wifi,
  Car,
  Utensils,
  BriefcaseBusiness,
  Waves,
  Fan,
  type LucideIcon,
} from "lucide-react";
import {
  defaults,
  features,
  filterCount,
  invalidBudget,
  refine,
  type Filters,
} from "@/lib/discovery";
import type { Stay } from "@/lib/stays";

type Props = {
  value: Filters;
  apply: (f: Filters) => void;
  items: Stay[];
};
const icons = new Map<string, LucideIcon>([
  ["Wi-Fi", Wifi],
  ["Free parking", Car],
  ["Kitchen", Utensils],
  ["Workspace", BriefcaseBusiness],
  ["Pool", Waves],
  ["Air conditioning", Fan],
] as const);
const available = (items: Stay[]) => [...new Set(items.flatMap(features))];
function toggle(f: Filters, a: string) {
  return {
    ...f,
    amenities: f.amenities.includes(a)
      ? f.amenities.filter((x) => x !== a)
      : [...f.amenities, a],
  };
}
export function Toolbar({
  value,
  apply,
  items,
  sort,
  order,
  open,
}: Props & { sort: string; order: (s: string) => void; open: () => void }) {
  const count = filterCount(value);
  return (
    <div className="refineBar">
      <button onClick={open} className="refineChip" data-active={!!count}>
        <SlidersHorizontal size={16} />
        Filters{count > 0 && " · " + count}
      </button>
      <label className="refineChip sortChip" data-active={!!sort}>
        <ArrowUpDown size={16} />
        {sort ? (sort === "low" ? "Lowest price" : "Highest price") : "Sort"}
        <select
          aria-label="Sort stays"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option value="">Recommended</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
        </select>
      </label>
      {available(items).map((a) => {
        const Icon = icons.get(a);
        return (
          <button
            key={a}
            className="refineChip"
            aria-pressed={value.amenities.includes(a)}
            onClick={() => apply(toggle(value, a))}
          >
            {Icon && <Icon size={16} />}
            {a}
          </button>
        );
      })}
    </div>
  );
}
export function FilterForm({
  value,
  apply,
  items,
  base,
  long,
}: Props & { base: Stay[]; long: boolean }) {
  const [f, set] = useState(value);
  const n = refine(base, long, f).length;
  const invalid = invalidBudget(f);
  return (
    <form
      className="refineForm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) apply(f);
      }}
    >
      <h3>Price per {long ? "month" : "night"} · KSh</h3>
      <div className="budget">
        {(["min", "max"] as const).map((k) => (
          <label key={k}>
            {k === "min" ? "Minimum" : "Maximum"}
            <input
              type="number"
              inputMode="numeric"
              placeholder="Any"
              min="0"
              value={f[k]}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {invalid && <p role="alert">Choose a valid price range.</p>}
      <label>
        Property type
        <select
          value={f.kind}
          onChange={(e) => set({ ...f, kind: e.target.value })}
        >
          <option value="">All types</option>
          {[...new Set(items.map((s) => s.kind))].sort().map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <h3>Bedrooms</h3>
      <div className="chipWrap">
        {[0, 1, 2, 3, 4].map((n) => (
          <button
            type="button"
            key={n}
            className="refineChip"
            aria-pressed={f.rooms === n}
            onClick={() => set({ ...f, rooms: n })}
          >
            {n ? n + "+" : "Any"}
          </button>
        ))}
      </div>
      {!!available(items).length && (
        <>
          <h3>Amenities</h3>
          <div className="chipWrap">
            {available(items).map((a) => (
              <button
                type="button"
                className="refineChip"
                key={a}
                aria-pressed={f.amenities.includes(a)}
                onClick={() => set(toggle(f, a))}
              >
                {f.amenities.includes(a) && <Check size={15} />}
                {a}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="line refineSubmit">
        <button type="button" className="link" onClick={() => set(defaults)}>
          Clear all
        </button>
        <button className="primary" disabled={invalid}>
          Show {n} {n === 1 ? "stay" : "stays"}
        </button>
      </div>
    </form>
  );
}
