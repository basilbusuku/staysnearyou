import { useRef, useEffect, useState, ReactNode } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Heart,
  Star,
  ArrowRight,
  BadgeCheck,
} from "lucide-react";
import Image from "next/image";
import {
  type Stay,
  type Range,
  price,
  money,
  dateKey,
  plusDays,
  overlaps,
  pretty,
} from "@/lib/stays";

export function Sheet({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; y: number } | null>(null);
  function release() {
    drag.current = null;
    const el = ref.current!;
    el.removeAttribute("data-dragging");
    el.style.removeProperty("translate");
  }
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div
          aria-hidden
          className="grip"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, y: e.clientY };
            ref.current!.dataset.dragging = "";
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (start?.id === e.pointerId)
              ref.current!.style.translate = "0 " + Math.max(0, e.clientY - start.y) + "px";
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            if (start?.id !== e.pointerId) return;
            release();
            if (e.clientY - start.y > 88) close();
          }}
          onLostPointerCapture={() => { if (drag.current) release(); }}
        />
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" className="round" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Guests({
  value,
  max,
  set,
}: {
  value: number;
  max: number;
  set: (n: number) => void;
}) {
  return (
    <div className="line guests">
      <strong>Guests</strong>
      <div className="row">
        <button
          aria-label="Remove guest"
          disabled={value <= 1}
          className="round"
          onClick={() => set(value - 1)}
        >
          <Minus />
        </button>
        {value}
        <button
          aria-label="Add guest"
          disabled={value >= max}
          className="round"
          onClick={() => set(value + 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

export function Dates({
  value,
  set,
  blocks,
  long,
}: {
  value: Range;
  set: (v: Range) => void;
  blocks: Range[];
  long: boolean;
}) {
  const today = dateKey();
  const [start, end] = value;
  const [month, change] = useState(() =>
    start
      ? Math.max(
          0,
          (Number(start.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
            Number(start.slice(5, 7)) -
            Number(today.slice(5, 7)),
        )
      : 0,
  );
  const first = new Date(today.slice(0, 7) + "-01T12:00:00Z");
  first.setUTCMonth(first.getUTCMonth() + month);
  const lead = (first.getUTCDay() + 6) % 7;
  const last = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <>
      <div className="line">
        <button
          className="round"
          aria-label="Previous month"
          disabled={!month}
          onClick={() => change(month - 1)}
        >
          <ChevronLeft />
        </button>
        <strong>
          {first.toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
          })}
        </strong>
        <button
          className="round"
          aria-label="Next month"
          onClick={() => change(month + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="days">
        {"MTWTFSS".split("").map((v, i) => (
          <small key={i}>{v}</small>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={i} />
        ))}
        {Array.from({ length: last }, (_, i) => {
          const day = plusDays(dateKey(first), i);
          const finish = start && !end && day > start;
          const unavailable =
            day < today ||
            (finish
              ? overlaps(blocks, start, day) ||
                (long && day < plusDays(start, 28))
              : overlaps(blocks, day, plusDays(day, 1)));
          return (
            <button
              aria-label={day}
              key={day}
              disabled={unavailable}
              className={
                day === start || day === end
                  ? "chosen"
                  : day > start && day < end
                    ? "between"
                    : ""
              }
              onClick={() => set(finish ? [start, day] : [day, ""])}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="line">
        <span>
          {start ? pretty(start) : "Check-in"} ·{" "}
          {end ? pretty(end) : long ? "28 nights minimum" : "Check-out"}
        </span>
        <button className="link" onClick={() => set(["", ""])}>
          Clear dates
        </button>
      </div>
    </>
  );
}

export function Photo({
  id,
  alt,
  large = false,
}: {
  id: number | string;
  alt: string;
  large?: boolean;
}) {
  const [loaded, setLoaded] = useState<number | string>();
  const [failed, setFailed] = useState<number | string>();
  if (failed === id)
    return <span className="photoMissing" role="img" aria-label={alt}>Photo unavailable</span>;
  return (
    <Image
      key={id}
      className={loaded === id ? "photoReady" : "photoPending"}
      onLoad={() => setLoaded(id)}
      onError={() => setFailed(id)}
      src={typeof id === "string" ? id : "/stays/" + id + ".jpg"}
      alt={alt}
      fill
      unoptimized={typeof id === "string"}
      sizes={large ? "100vw" : "(max-width: 760px) 76vw, 340px"}
      loading={large ? "eager" : "lazy"}
      fetchPriority={large ? "high" : "auto"}
      draggable={false}
    />
  );
}

export function LoadingStays() {
  return (
    <div className="loadingStays" role="status" aria-label="Loading stays">
      {[0, 1, 2, 3].map(i => <div key={i} aria-hidden><span /></div>)}
    </div>
  );
}

export type CardActions = {
  savingDisabled?: boolean;
  long: boolean;
  saved: number[];
  toggle: (n: number) => void;
};
export function Card({
  savingDisabled,
  stay: s,
  nights = 0,
  long,
  saved,
  toggle,
}: CardActions & { stay: Stay; nights?: number }) {
  const on = saved.includes(s.id);
  return (
    <article className="card">
      <a href={"#stay/" + s.id}>
        <div className="pic">
          <Photo id={s.photo} alt={s.name} />
          {s.verified ? (
            <span className="badge verifiedHost">
              <BadgeCheck size={14} />
              Verified
            </span>
          ) : (
            s.rating >= 4.96 && <span className="badge">Guest favourite</span>
          )}
        </div>
        <strong>{s.name}</strong>
        <div className="meta">
          {nights && !long
            ? money(s.rate * nights) +
              " for " +
              nights +
              (nights === 1 ? " night" : " nights")
            : price(s, long)}{" "}
          {s.rating > 0 && (
            <>
              · <Star size={11} fill="currentColor" />
              {s.rating}
            </>
          )}
        </div>
      </a>
      <button
        aria-label={(on ? "Unsave " : "Save ") + s.name}
        aria-pressed={on}
        disabled={savingDisabled}
        className="heart"
        onClick={() => toggle(s.id)}
      >
        <Heart fill={on ? "#e43759" : "#0007"} strokeWidth={1.7} />
      </button>
    </article>
  );
}

export function Rail({
  title,
  items,
  open,
  clear,
  ...actions
}: CardActions & {
  title: string;
  items: Stay[];
  open?: () => void;
  clear?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, update] = useState([true, false]);
  useEffect(() => {
    const el = ref.current!;
    const check = () =>
      update([
        el.scrollLeft < 2,
        el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      ]);
    const o = new ResizeObserver(check);
    o.observe(el);
    el.addEventListener("scroll", check);
    return () => {
      o.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [items.length]);
  return (
    <section className="rail">
      <div className="line">
        <h2>
          {open ? (
            <button className="title" onClick={open}>
              {title}
              <span className="round">
                <ArrowRight />
              </span>
            </button>
          ) : (
            title
          )}
        </h2>
        {clear && (
          <button className="link clearRecent" onClick={clear}>
            Clear history
          </button>
        )}
        <div className="arrows">
          {[ChevronLeft, ChevronRight].map((Icon, i) => (
            <button
              key={i}
              className="round"
              aria-label={(i ? "Next " : "Previous ") + title}
              disabled={edge[i]}
              onClick={() =>
                ref.current!.scrollBy({
                  left: ref.current!.clientWidth * (i ? 1 : -1),
                })
              }
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className="track" ref={ref}>
        {items.map((s) => (
          <Card key={s.id} stay={s} {...actions} />
        ))}
      </div>
    </section>
  );
}
