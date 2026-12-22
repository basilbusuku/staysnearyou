"use client";
import { useCallback, useState, useEffect, useSyncExternalStore, useRef } from "react";
import { FilterForm, Toolbar } from "./filters";
import { DestinationGuides, DestinationInfo, GuideSuggestions } from "./destinations";
import {
  defaults,
  refine,
  nights,
  filterCount,
  inArea,
  matchesPlace,
  suggestions,
  type Bounds,
} from "@/lib/discovery";
import { useRecent, useSaved } from "./use-discovery";
import { useRouter } from "next/navigation";
import Enquiry from "./enquiry";
import { AuthForm, SignOut, useAccount } from "./auth";
import { Trips, TripStart, TripSummary } from "./trips";
import { WhatsApp } from "./whatsapp";
import dynamic from "next/dynamic";
import {
  Search,
  BadgeCheck,
  CircleHelp,
  CalendarCheck,
  CalendarDays,
  Users,
  ArrowUpRight,
  KeyRound,
  Copy,
  MessageCircle,
  Heart,
  Menu,
  CircleUserRound,
  MapPin,
  BriefcaseBusiness,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Wifi,
  Car,
  Utensils,
  Share,
  LayoutGrid,
  Star,
  Compass,
  Navigation,
  Map as MapIcon,
  Check,
} from "lucide-react";
import { fetchCatalog } from "@/lib/listings";
import { Art, Mini } from "./art";
import { Card, Dates, Guests, Sheet, Rail, Photo, LoadingStays } from "./controls";
import { forgetOffline, offlineKey, snapshot } from "@/lib/offline";
import {
  stays as samples,
  type Stay,
  cities,
  type Range,
  price,
  money,
  pretty,
  overlaps,
} from "@/lib/stays";

const Locator = dynamic(() => import("./locator"), {
  ssr: false,
  loading: () => <div className="locator" />,
});
function PropertyMap({ stay, long }: { stay: Stay; long: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        show(true);
        observer.disconnect();
      }
    }, { rootMargin: "360px" });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref}>{visible ? <Locator items={[stay]} long={long} /> :
    <div className="locator" aria-label="Loading area map" />}</div>;
}
const subscribe = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
type Request = {
  id: number;
  dates: Range;
  guests: number;
  status: "Pending" | "Confirmed" | "Declined";
};
type Data = {
  saved: number[];
  calendar: Record<number, Range[]>;
  trips: Request[];
};
const initial: Data = { saved: [], calendar: {}, trips: [] };
const tabs = ["Short stays", "Long stays", "Map view"];
const count = (n: number, label: string) =>
  n + " " + label + (n === 1 ? "" : "s");
function navigate(next: string) {
  window.location.hash = next;
}
const nav = [
  ["Explore", "home", Search],
  ["Saved", "saved", Heart],
  ["Trips", "trips", BriefcaseBusiness],
  ["Account", "account", CircleUserRound],
] as const;
const empty: Record<string, string> = {
  saved: "Save a stay you love",
  trips: "Where to next?",
  mylistings: "List your first stay",
  results: "No stays found",
  map: "No stays found",
  stay: "Stay not found",
};
const iso = (r: Range) =>
  r[0] && r[1] ? pretty(r[0]) + " to " + pretty(r[1]) : "Add dates";
const landmark: [number, number][] = [
  [-1.2887, 36.8233],
  [-4.293, 39.58],
  [-0.717, 36.432],
  [-4.062, 39.68],
];

export default function Home() {
  const router = useRouter();
  const user = useAccount();
  const route = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1) || "home",
    () => "home",
  );
  const [view, num] = route.split("/");
  useEffect(() => {
    if (view === "console") router.replace("/console");
  }, [router, view]);
  const [catalog, setCatalog] = useState<Stay[]>([]);
  const [loaded, ready] = useState(false);
  const [offline, fail] = useState(false);
  useEffect(() => {
    let active = true;
    let version = 0;
    function disconnect() {
      version++;
      fail(true);
      ready(true);
    }
    async function refresh() {
      if (!navigator.onLine) return disconnect();
      const request = ++version;
      try {
        const data = await fetchCatalog();
        if (active && version === request) {
          setCatalog(data);
          fail(false);
        }
      } catch {
        if (active && version === request) fail(true);
      } finally {
        if (active && version === request) ready(true);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 5 * 60 * 1000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", disconnect);
    if (location.hash === "#mylistings") router.replace("/mylistings");
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", disconnect);
    };
  }, [router]);
  const demo =
    process.env.NEXT_PUBLIC_SHOW_SAMPLE_STAYS === "true" &&
    loaded &&
    !offline &&
    !catalog.length;
  const all = demo ? samples : catalog;
  const stay =
    view === "stay" ? all.find((s) => s.id === Number(num)) : undefined;
  const [data, update] = useState(initial);
  const [monthlyMode, mode] = useState(false);
  const long = stay
    ? !stay.rate || (!!stay.monthly && monthlyMode)
    : monthlyMode;
  const stays = all.filter((s) => (long ? s.monthly : s.rate));
  const featured = stays.filter(s => s.live && s.verified && s.featuredUntil);
  const destinations = demo ? cities : [...new Set(stays.map((s) => s.city))];
  const [place, where] = useState("");
  const [area, setArea] = useState<Bounds>();
  const [guideArea, setGuideArea] = useState("");
  const searchArea = useCallback((bounds: Bounds) => {
    setGuideArea("");
    setArea(bounds);
  }, []);
  const [mapVersion, resetMap] = useState(0);
  function clearArea() {
    setGuideArea("");
    setArea(undefined);
    resetMap((n) => n + 1);
  }
  const [filters, setFilters] = useState(defaults);
  const [sort, order] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [dates, when] = useState<Range>(["", ""]);
  const [guests, who] = useState(1);
  const [modal, show] = useState("");
  useEffect(() => {
    if (!user || !new URLSearchParams(location.search).has("recovery")) return;
    const frame = requestAnimationFrame(() => show("Reset password"));
    return () => cancelAnimationFrame(frame);
  }, [user]);
  const [photo, see] = useState(0);
  const [compact, shrink] = useState(false);
  const [notice, tell] = useState("");
  useEffect(() => {
    const scroll = () => shrink(window.scrollY > 124);
    window.addEventListener("scroll", scroll);
    const frame = requestAnimationFrame(() => {
      try {
        update(
          JSON.parse(localStorage.getItem("sny-preview-v1") || "null") ??
            initial,
        );
      } catch {}
      scroll();
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => {
      show("");
      tell("");
    });
    return () => cancelAnimationFrame(frame);
  }, [route]);
  function save(patch: Partial<Data>) {
    const next = { ...data, ...patch };
    update(next);
    try {
      localStorage.setItem("sny-preview-v1", JSON.stringify(next));
    } catch {
      tell("Storage unavailable. Changes will last until reload.");
    }
  }
  function go(next: string) {
    if (next === "account") {
      open("My account");
      return;
    }
    if (next === "mylistings" || next === "console") {
      router.push("/" + next);
      return;
    }
    show("");
    navigate(next);
    window.scrollTo(0, 0);
  }
  function reset() {
    clearArea();
    setFilters(defaults);
    order("");
    where("");
    when(["", ""]);
    who(1);
    go("home");
  }
  function tab(i: number) {
    if (i === 2) {
      go("map");
      return;
    }
    mode(i === 1);
    reset();
  }
  const cloud = useSaved(demo ? undefined : user?.id);
  const syncing = !!user && !demo;
  const localIds = data.saved.filter((id) => (demo ? id < 1000 : id >= 1000));
  const saved = user === undefined ? [] : syncing ? cloud.ids : localIds;
  const imports =
    syncing && cloud.ready
      ? localIds.filter(
          (id) => !saved.includes(id) && catalog.some((s) => s.id === id),
        )
      : [];
  const recent = useRecent(
    user === undefined || !loaded
      ? undefined
      : "sny-recent-" + (demo ? "sample-" : "live-") + (user?.id ?? "guest"),
    stay?.id,
  );
  const byId = new Map(all.map((s) => [s.id, s]));
  const ordered = (ids: number[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const viewed = ordered(recent.ids);
  useEffect(() => {
    if (!loaded || offline || demo || user === undefined) return;
    const places = recent.ids.flatMap(id => catalog.filter(s => s.id === id));
    if (!places.length) return forgetOffline();
    try {
      sessionStorage.setItem(offlineKey, JSON.stringify(snapshot(places, Date.now())));
    } catch { forgetOffline(); }
  }, [catalog, recent.ids, user, loaded, offline, demo]);
  const { trips, calendar } = demo ? data : initial;
  const actions = {
    long,
    saved,
    savingDisabled: user === undefined || (syncing && (!cloud.ready || offline)),
    toggle: (id: number) => {
      if (user === undefined) return;
      if (syncing) {
        if (!cloud.ready) return cloud.retry();
        void cloud.change([id], !saved.includes(id));
        return;
      }
      save({
        saved: saved.includes(id)
          ? data.saved.filter((n) => n !== id)
          : [id, ...data.saved],
      });
    },
  };
  const blocked = (id: number): Range[] => [
    ...(catalog.find((s) => s.id === id)?.blocks ?? calendar[id] ?? []),
    ...trips
      .filter((t) => t.id === id && t.status === "Confirmed")
      .map((t) => t.dates),
  ];
  const eligible = stays.filter(
    (s) =>
      s.guests >= guests && (!dates[1] || !overlaps(blocked(s.id), ...dates)),
  );
  const matches = refine(
    eligible.filter((s) => matchesPlace(s, place)),
    long,
    filters,
    sort,
  );
  const results =
    view === "saved"
      ? ordered(saved)
      : area
        ? matches.filter((s) => inArea(s.position, area))
        : matches;
  const duration = nights(dates);
  const heading =
    view === "saved"
      ? "Saved stays"
      : view === "preview"
        ? "Preview requests"
        : view === "trips"
          ? "My trips"
          : (long ? "Long stays" : "Stays") + " in " + (place || guideArea || "Kenya");
  const browse = (city: string) => {
    clearArea();
    setFilters(defaults);
    order("");
    where(city);
    when(["", ""]);
    who(1);
    go("results");
  };
  const open = (key: string) => {
    tell("");
    show(key);
  };
  const isSearch = view === "results" || view === "map";
  const filtered = isSearch && filterCount(filters) > 0;
  const missing = (
    <div className="empty">
      <Art type={view} />
      <h2>{offline && isSearch ? "Couldn’t load stays" : empty[view] ?? "Page not found"}</h2>
      <button
        className="primary"
        onClick={() => {
          if (offline && isSearch) location.reload();
          else if (filtered) setFilters(defaults);
          else if (isSearch && stays.length) {
            clearArea();
            where("");
            when(["", ""]);
            who(1);
          }
          else reset();
        }}
      >
        {offline && isSearch ? "Try again" : filtered ? "Clear filters" :
          isSearch && stays.length ? "Show all stays" : isSearch ? "Explore Kenya" : "Explore stays"}
      </button>
    </div>
  );
  const cardList = (
    <div className="gridCards">
      {results.map((s) => (
        <Card
          key={s.id}
          stay={s}
          {...actions}
          nights={view === "saved" ? 0 : duration}
        />
      ))}
    </div>
  );
  const photos = stay
    ? (stay.photos ?? [...new Set([stay.photo, 24, 25, 26, 28, 31, 30])])
    : [];
  const clash = stay && dates[1] && overlaps(blocked(stay.id), ...dates);
  const summary = guests + " guest" + (guests > 1 ? "s" : "");
  const message = stay
    ? "Hi " +
      stay.host +
      ", is your " +
      stay.name +
      " available from " +
      iso(dates) +
      " for " +
      summary +
      "?"
    : "";
  const valid =
    duration >= (long ? 28 : 1) && !clash && guests <= (stay?.guests ?? 8);
  useEffect(() => {
    if (modal !== "Photos" || photos.length < 2) return;
    const move = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight")
        see(
          (i) =>
            (i + (e.key === "ArrowLeft" ? -1 : 1) + photos.length) %
            photos.length,
        );
    };
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, [modal, photos.length]);
  const contact = () => open(valid ? "Your details" : "Choose dates");
  const shareLink =
    modal === "Share stay" && stay ? location.origin + "/#stay/" + stay.id : "";
  const detail = !!stay;
  const booking = modal === "Choose dates" ? stay : undefined;
  const small = compact || view !== "home";
  const search = (
    <button className="miniSearch" onClick={() => open("Find a stay")}>
      <Search size={19} />
      <span>{place || guideArea || "Anywhere in Kenya"}</span>
      <span>{dates[1] ? iso(dates) : "Anytime"}</span>
      <span>{guests === 1 ? "Add guests" : summary}</span>
    </button>
  );
  const brand = (
    <button className="brand" onClick={reset} aria-label="StaysNearYou home">
      <span aria-hidden className="brandMark" />
      <span>StaysNearYou</span>
    </button>
  );
  const categories = (
    <nav aria-label="Explore stays">
      {tabs.map((t, i) => (
        <button
          key={t}
          aria-pressed={(view === "map" ? 2 : Number(long)) === i}
          className={(view === "map" ? 2 : Number(long)) === i ? "active" : ""}
          onClick={() => tab(i)}
        >
          <Mini i={i} />
          {t}
        </button>
      ))}
    </nav>
  );
  const priceLine = stay && (
    <span className="rate">
      {price(stay, long).split(" / ")[0]}{" "}
      <small>/ {long ? "month" : "night"}</small>
    </span>
  );
  const quote = stay && valid && (
    <div className="tripQuote">
      <span>
        {long
          ? count(duration, "night") + " · Monthly rate"
          : money(stay.rate) + " × " + count(duration, "night")}
      </span>
      <strong>
        {long ? money(stay.monthly) + " / month" : money(stay.rate * duration)}
      </strong>
    </div>
  );
  const book = stay && (
    <>
      <button className="datebox" onClick={() => open("Choose dates")}>
        {["Check-in", "Check-out"].map((v, i) => (
          <span key={v}>
            <b>{v}</b>
            {dates[i] ? pretty(dates[i]) : "Add date"}
          </span>
        ))}
      </button>
      <Guests value={guests} set={who} max={stay.guests} />
      {quote}
      {clash && <p role="alert">These nights are taken</p>}
      <button className="primary full" disabled={offline} onClick={contact}>
        <WhatsApp />
        Enquire with host
      </button>
      <small>Host confirmation required · No payment here</small>
    </>
  );
  const queue = trips
    .map((t, i) => ({ ...t, index: i }))
    .filter((t) => t.status === "Pending");
  const inbox =
    view === "trips" ? trips.map((t, index) => ({ ...t, index })) : queue;
  function decide(index: number, status: Request["status"]) {
    const t = trips[index];
    if (status === "Confirmed" && overlaps(blocked(t.id), ...t.dates)) {
      tell("Dates no longer available");
      return;
    }
    save({
      trips: trips.map((item, i) => (i === index ? { ...item, status } : item)),
    });
  }
  return (
    <>
      <header className={small ? "small" : "landing"}>
        <div className="top wrap">
          {brand}
          {small ? search : categories}
          <div className="row account">
            <button onClick={() => go("mylistings")}>List your stay</button>
            <button
              className="round"
              aria-label="My account"
              onClick={() => open("My account")}
            >
              {user?.email ? (
                <span className="member">{user.email[0].toUpperCase()}</span>
              ) : (
                <CircleUserRound />
              )}
            </button>
            <button
              className="round"
              aria-label="Menu"
              onClick={() => open("Menu")}
            >
              <Menu />
            </button>
          </div>
        </div>
        <div className="mobile">
          {detail ? (
            <div className="line">
              <button
                className="round"
                aria-label="Back"
                onClick={() => (history.length > 1 ? history.back() : reset())}
              >
                <ArrowLeft />
              </button>
              <div className="row">
                <button aria-label="Share" onClick={() => open("Share stay")}>
                  <Share />
                </button>
                <button
                  aria-label={saved.includes(stay.id) ? "Unsave" : "Save"}
                  disabled={actions.savingDisabled}
                  aria-pressed={saved.includes(stay.id)}
                  onClick={() => actions.toggle(stay.id)}
                >
                  <Heart
                    fill={saved.includes(stay.id) ? "currentColor" : "none"}
                  />
                </button>
              </div>
            </div>
          ) : (
            <>
              {view === "home" ? (
                <>
                  {compact ? search : brand}
                  {categories}
                </>
              ) : (
                search
              )}
            </>
          )}
        </div>
      </header>
      <main
        key={route}
        className={
          "wrap " + (detail ? "detail" : view === "home" ? "landingMain" : "")
        }
      >
        {offline && (
          <div className="discoveryNote" role="status">
            Live updates unavailable. Check rates and dates when connected.
          </div>
        )}
        {cloud.failure && (
          <div className="discoveryNote" role="alert">
            {cloud.failure}
            <button className="link" onClick={cloud.retry}>
              Retry
            </button>
          </div>
        )}
        {view === "home" ? (
          <>
            <section className={long ? "coastHero monthlyHero" : "coastHero"}>
              <div className="coastCopy">
                <span>{long ? "Monthly stays" : "Short stays"} across Kenya</span>
                <h1>
                  {long ? (
                    <>
                      Stay a little
                      <br />
                      <em>longer.</em>
                    </>
                  ) : (
                    <>
                      Find your place
                      <br />
                      in <em>Kenya.</em>
                    </>
                  )}
                </h1>
              </div>
              <div className="bar">
                {[
                  ["Where", place || "Search destinations"],
                  ["When", iso(dates)],
                  ["Who", guests === 1 ? "Add guests" : summary],
                ].map(([k, v]) => (
                  <button
                    key={k}
                    onClick={() =>
                      open(
                        k === "Where"
                          ? "Find a stay"
                          : k === "When"
                            ? "Choose dates"
                            : "Guests",
                      )
                    }
                  >
                    {k === "Where" ? (
                      <MapPin />
                    ) : k === "When" ? (
                      <CalendarDays />
                    ) : (
                      <Users />
                    )}
                    <b>{k}</b>
                    <span>{v}</span>
                  </button>
                ))}
                <button
                  aria-label="Search"
                  className="searchBtn"
                  onClick={() => dates[0] && !dates[1] ? open("Choose dates") : go("results")}
                >
                  <Search size={19} />
                </button>
              </div>
              <button className="coastSearch" onClick={() => open("Find a stay")}>
                <Search size={20} />
                <span><b>{place || "Where to?"}</b>
                  <small>{dates[1] ? iso(dates) : "Any dates"} · {guests === 1 ? "Add guests" : summary}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            </section>
            <DestinationGuides open={open} />
            {!offline && featured.length > 0 && (
              <Rail title="Featured stays · Sponsored" items={featured} {...actions} />
            )}
            {viewed.length > 0 && (
              <Rail
                title="Recently viewed"
                items={viewed}
                clear={() => { forgetOffline(); recent.clear(); }}
                {...actions}
              />
            )}
            {!loaded ? (
              <LoadingStays />
            ) : !all.length && !offline ? (
              <section className="hostInvite">
                <div className="hostKey">
                  <KeyRound size={25} />
                </div>
                <div>
                  <h2>Be the first to host</h2>
                  <p>
                    No {long ? "monthly" : "nightly"} stays listed yet. Share
                    your place with guests across Kenya.
                  </p>
                </div>
                <button className="primary" onClick={() => go("mylistings")}>
                  List your stay <ArrowUpRight size={17} />
                </button>
              </section>
            ) : !all.length ? (
              <div className="empty" role="status">
                <Art type="results" />
                <h2>Couldn’t load stays</h2>
                <button className="primary" onClick={() => location.reload()}>
                  Try again
                </button>
              </div>
            ) : !destinations.length ? (
              <div className="empty">
                <Art type="results" />
                <h2>No {long ? "monthly" : "nightly"} stays yet</h2>
                <button className="primary" onClick={() => tab(long ? 0 : 1)}>
                  Switch stays
                </button>
              </div>
            ) : (
              destinations.map((city, i) => (
                <Rail
                  key={city}
                  title={
                    long
                      ? "Monthly stays in " + city
                      : catalog.length
                        ? "Stays in " + city
                        : [
                            "Popular homes in Nairobi",
                            "Stay in Diani Beach",
                            "Weekend stays in Naivasha",
                            "Explore Mombasa",
                          ][i]
                  }
                  items={stays.filter((s) => s.city === city)}
                  open={() => browse(city)}
                  {...actions}
                />
              ))
            )}
          </>
        ) : view === "stay" && !loaded && !stay ? (
          <LoadingStays />
        ) : stay ? (
          <>
            <div className="crumb">
              <button onClick={reset}>Kenya</button>
              <ChevronRight />
              <button onClick={() => browse(stay.city)}>{stay.city}</button>
              <ChevronRight />
              {stay.area}
            </div>
            <div className="line intro">
              <div>
                <h1>
                  {stay.name}, {stay.city}
                </h1>
                <div className="row">
                  <MapPin size={16} />
                  {stay.area}, Kenya{" "}
                  {stay.rating > 0 && (
                    <>
                      · <Star fill="currentColor" size={14} />
                      {stay.rating}
                    </>
                  )}
                </div>
              </div>
              <div className="row">
                <button className="outline" onClick={() => open("Share stay")}>
                  <Share />
                  Share
                </button>
                <button
                  className="outline"
                  disabled={actions.savingDisabled}
                  aria-pressed={saved.includes(stay.id)}
                  onClick={() => actions.toggle(stay.id)}
                >
                  <Heart
                    fill={saved.includes(stay.id) ? "currentColor" : "none"}
                  />
                  {saved.includes(stay.id) ? "Saved" : "Save"}
                </button>
              </div>
            </div>
            <div className={"gallery photos-" + photos.length}>
              {photos.slice(0, 5).map((p, i) => (
                <button
                  key={p}
                  onClick={() => {
                    see(i);
                    open("Photos");
                  }}
                >
                  <Photo
                    id={p}
                    large={!i}
                    alt={stay.name + " photo " + (i + 1)}
                  />
                </button>
              ))}
              <button
                className="outline all"
                onClick={() => {
                  see(0);
                  open("Photos");
                }}
              >
                <LayoutGrid />
                {photos.length === 1
                  ? "View photo"
                  : "Show all " + photos.length + " photos"}
              </button>
            </div>
            <div className="stayJumps">
              <button
                onClick={() =>
                  document.getElementById("overview")?.scrollIntoView()
                }
              >
                Overview
              </button>
              {!!(stay.amenities?.length ?? 1) && (
                <button
                  onClick={() =>
                    document.getElementById("offers")?.scrollIntoView()
                  }
                >
                  Amenities
                </button>
              )}
              <button
                onClick={() =>
                  document.getElementById("location")?.scrollIntoView()
                }
              >
                Location
              </button>
              <button onClick={() => open("Choose dates")}>Availability</button>
            </div>
            <div className="columns">
              <div>
                <section id="overview">
                  <h2>
                    Entire {stay.kind.toLowerCase()} in {stay.area}
                  </h2>
                  {stay.guests} guests ·{" "}
                  {count(stay.bedrooms ?? stay.guests / 2, "bedroom")} ·{" "}
                  {count(stay.beds ?? stay.guests / 2, "bed")} ·{" "}
                  {count(stay.baths ?? Math.ceil(stay.guests / 4), "bath")}
                </section>
                <section className="row">
                  <span className="avatar">{stay.host[0]}</span>
                  <div>
                    <h3>Hosted by {stay.host}</h3>
                    {stay.verified && (
                      <small className="verifiedHost">
                        <BadgeCheck size={16} />
                        Verified owner
                      </small>
                    )}
                    {!stay.photos && <small>Sample listing</small>}
                  </div>
                </section>
                <section>
                  <h2>About this place</h2>
                  <p>
                    {stay.description ?? (
                      <>
                        A private {stay.kind.toLowerCase()} in {stay.area} with
                        a furnished kitchen, natural light and space for{" "}
                        {stay.guests}.{" "}
                        {stay.city === "Diani Beach"
                          ? "Spend the morning by the water and come home for lunch."
                          : stay.city === "Naivasha"
                            ? "A quiet base for exploring the lake."
                            : "Settle in with fast Wi-Fi and a dedicated workspace."}
                      </>
                    )}
                  </p>
                </section>
                {!!(stay.amenities?.length ?? 1) && (
                  <section id="offers">
                    <h2>What this place offers</h2>
                    <div className="amenities">
                      {stay.amenities ? (
                        stay.amenities.map((a) => (
                          <span key={a}>
                            <Check />
                            {a}
                          </span>
                        ))
                      ) : (
                        <>
                          <span>
                            <Wifi />
                            Wi-Fi
                          </span>
                          <span>
                            <Car />
                            Free parking
                          </span>
                          <span>
                            <Utensils />
                            Kitchen
                          </span>
                          <span>
                            <BriefcaseBusiness />
                            Workspace
                          </span>
                        </>
                      )}
                    </div>
                  </section>
                )}
                {stay.rules !== "" && (
                  <section>
                    <h2>House rules</h2>
                    {stay.rules ?? (
                      <>
                        Check-in after 2 pm · Check-out by 11 am
                        <br />
                        No parties or events
                      </>
                    )}
                  </section>
                )}
                <section className="bookingHelp">
                  <button
                    className="line"
                    onClick={() => open("How booking works")}
                  >
                    <span className="row">
                      <CalendarCheck size={21} />
                      How booking works
                    </span>
                    <ChevronRight size={18} />
                  </button>
                </section>
                <section id="location">
                  <h2>Where you’ll be</h2>
                  <p>
                    {stay.area}, {stay.city}. Exact directions after
                    confirmation.
                  </p>
                  <PropertyMap stay={stay} long={long} />
                </section>
              </div>
              <aside id="booking">
                {priceLine}
                {book}
              </aside>
            </div>
            {stays.some((s) => s.city === stay.city && s.id !== stay.id) && (
              <Rail
                title={"More places in " + stay.city}
                open={() => browse(stay.city)}
                items={stays.filter(
                  (s) => s.city === stay.city && s.id !== stay.id,
                )}
                {...actions}
              />
            )}
            <div className="mobileBook">
              <button
                className="editDates"
                aria-label="Edit dates and guests"
                onClick={() => open("Choose dates")}
              >
                {valid && !long ? (
                  <span className="rate">
                    {money(stay.rate * duration)}{" "}
                    <small>for {count(duration, "night")}</small>
                  </span>
                ) : (
                  priceLine
                )}
                <span className="link">
                  {dates[1] ? iso(dates) : "Add dates"}
                </span>
              </button>
              <button className="primary" disabled={offline} onClick={contact}>
                {valid ? (
                  <>
                    <WhatsApp />
                    Enquire
                  </>
                ) : (
                  "Check dates"
                )}
              </button>
            </div>
          </>
        ) : ["map", "results", "saved"].includes(view) ? (
          <>
            <div className="line heading">
              <div>
                <h1>{heading}</h1>
                <small aria-live="polite">
                  {count(results.length, "stay")}
                  {view !== "saved" && area && " in this area"}
                </small>
              </div>
              {view !== "saved" && (
                <button
                  className="outline"
                  onClick={() => go(view === "map" ? "results" : "map")}
                >
                  {view === "map" ? <LayoutGrid /> : <MapIcon />}
                  {view === "map" ? "List" : "Map"}
                </button>
              )}
            </div>
            {view === "saved" && !demo && user === null && (
              <div className="discoveryNote">
                Saved on this device
                <button className="link" onClick={() => open("My account")}>
                  Sign in to sync
                </button>
              </div>
            )}
            {view === "saved" && imports.length > 0 && (
              <div className="discoveryNote">
                {count(imports.length, "stay")} saved on this device
                <button
                  className="link"
                  onClick={async () => {
                    if (await cloud.change(imports, true))
                      save({
                        saved: data.saved.filter((id) => !imports.includes(id)),
                      });
                  }}
                >
                  Add to my account
                </button>
              </div>
            )}
            {view !== "saved" && area && (
              <div className="discoveryNote">
                <MapIcon size={17} /> Map area
                <button className="link" onClick={clearArea}>
                  Show all areas
                </button>
              </div>
            )}
            {view !== "saved" && (
              <Toolbar
                value={filters}
                apply={setFilters}
                items={stays}
                sort={sort}
                order={order}
                open={() => open("Filters")}
              />
            )}
            {!loaded ||
            (view === "saved" &&
              (user === undefined || (syncing && !cloud.ready))) ? (
              !cloud.failure && (
                <LoadingStays />
              )
            ) : view === "map" ? (
              <div className="split">
                <Locator
                  key={mapVersion}
                  bounds={area}
                  searchArea={matches.length ? searchArea : undefined}
                  items={matches}
                  long={long}
                  nights={duration}
                />
                {!matches.length ? (
                  missing
                ) : results.length ? (
                  cardList
                ) : (
                  <div className="empty">
                    <Art type="results" />
                    <h2>No stays in this area</h2>
                    <button className="outline" onClick={clearArea}>
                      Show all areas
                    </button>
                  </div>
                )}
              </div>
            ) : !results.length ? (
              missing
            ) : (
              cardList
            )}
          </>
        ) : view === "console" ? (
          <div className="empty">
            <Art type="console" />
            Opening Console…
          </div>
        ) : ["trips", "preview"].includes(view) ? (
          <div className="workspace tripWorkspace">
            <div className="line heading">
              <h1>{heading}</h1>
              {view === "trips" ? (
                <button className="outline" onClick={() => open("My account")}>
                  <CircleUserRound />
                  {user ? "Account" : "Sign in"}
                </button>
              ) : (
                <small>Local preview</small>
              )}
            </div>
            {view === "trips" && user && (
              <Trips
                key={user.id}
                explore={reset}
                catalog={catalog}
                hasSamples={!!inbox.length}
              />
            )}
            {view === "trips" && user === null && (
              <button className="tripSign" onClick={() => open("My account")}>
                <BriefcaseBusiness />
                <span>
                  <b>Keep your trips together</b>
                  <small>
                    Sign in before you enquire to track requests and get
                    directions.
                  </small>
                </span>
                <ChevronRight />
              </button>
            )}
            {view === "trips" && inbox.length > 0 && (
              <h2>Sample trips on this device</h2>
            )}
            <>
              {notice && <p role="status">{notice}</p>}
              {!inbox.length ? (
                view === "trips" ? (
                  user === null ? (
                    <TripStart explore={reset} />
                  ) : null
                ) : (
                  missing
                )
              ) : (
                inbox.map((t) => {
                  const s = samples[t.id],
                    pin = landmark[Math.floor(t.id / 8)];
                  return (
                    <section className="tripList" key={t.index}>
                      <article className="sampleTrip">
                        <TripSummary
                          stay={s}
                          trip={{
                            id: String(t.index),
                            listing: t.id,
                            city: s.city,
                            name: s.name,
                            arrival: t.dates[0],
                            departure: t.dates[1],
                            guests: t.guests,
                            status:
                              t.status === "Pending"
                                ? "pending"
                                : t.status === "Confirmed"
                                  ? "confirmed"
                                  : "declined",
                            pin: null,
                          }}
                        />
                        {view === "preview" ? (
                          <div className="row">
                            <button
                              className="primary"
                              onClick={() => decide(t.index, "Confirmed")}
                            >
                              Confirm
                            </button>
                            <button
                              className="outline"
                              onClick={() => decide(t.index, "Declined")}
                            >
                              Decline
                            </button>
                          </div>
                        ) : t.status === "Confirmed" ? (
                          <>
                            <h3>Sample arrival point</h3>
                            <Locator items={[s]} pin={pin} long={false} />
                            <a
                              className="outline"
                              href={
                                "https://www.google.com/maps/dir/?api=1&destination=" +
                                pin.join(",") +
                                "&travelmode=driving"
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Navigation />
                              Preview directions
                            </a>
                          </>
                        ) : (
                          t.status === "Pending" && (
                            <button
                              className="link"
                              onClick={() => go("preview")}
                            >
                              Preview host response
                            </button>
                          )
                        )}
                      </article>
                    </section>
                  );
                })
              )}
            </>
            {view === "trips" &&
              (ordered(saved).length > 0 || viewed.length > 0) && (
                <Rail
                  title={
                    ordered(saved).length ? "Saved stays" : "Recently viewed"
                  }
                  items={ordered(saved).length ? ordered(saved) : viewed}
                  open={ordered(saved).length ? () => go("saved") : undefined}
                  {...actions}
                />
              )}
          </div>
        ) : (
          missing
        )}
      </main>
      <footer>
        <div className="wrap">
          {destinations.length > 0 && <h2>Explore Kenya</h2>}
          <div className="links">
            {destinations.map((city) => (
              <button key={city} onClick={() => browse(city)}>
                {city}
                <small>
                  {count(stays.filter((s) => s.city === city).length, "stay")}
                </small>
              </button>
            ))}
          </div>
          <div className="line">
            <small>© 2026 StaysNearYou {demo && "· Sample stays"}</small>
            <div className="row">
              <button onClick={() => go("mylistings")}>My Listings</button>
              <button onClick={() => open("How booking works")}>
                Booking help
              </button>
              <span>English · KES</span>
            </div>
          </div>
        </div>
      </footer>
      {!detail && (
        <div className="bottom">
          {nav.map(([name, key, Icon]) => (
            <button
              className={view === key ? "selected" : ""}
              key={key}
              onClick={() => (key === "home" ? reset() : go(key))}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
      )}
      {modal && (
        <Sheet close={() => show("")} title={modal}>
          <DestinationInfo
            title={modal}
            available={stays.some(s => matchesPlace(s, modal))}
            explore={(city, bounds) => {
              clearArea();
              setFilters(defaults);
              order("");
              where(bounds ? "" : city);
              if (bounds) {
                setGuideArea(city);
                setArea(bounds);
              }
              go(bounds ? "map" : "results");
            }}
          />
          {modal === "How booking works" && (
            <div className="bookingGuide">
              <div>
                <MessageCircle />
                <div>
                  <h3>Ask the host</h3>
                  <p>
                    Select dates and guests, then send your details. The host
                    receives your enquiry in My Listings and can reply on
                    WhatsApp.
                  </p>
                </div>
              </div>
              <div>
                <CalendarCheck />
                <div>
                  <h3>Confirm the details</h3>
                  <p>
                    Check the total price, cancellation terms and check-in time
                    with the host. StaysNearYou doesn’t collect payments. Your
                    stay is booked when the host confirms.
                  </p>
                </div>
              </div>
              <div>
                <Navigation />
                <div>
                  <h3>Find your stay</h3>
                  <p>
                    Sign in before you enquire to unlock directions in My Trips
                    after confirmation. If you enquire as a guest, ask the host
                    for directions.
                  </p>
                </div>
              </div>
              <button className="outline full" onClick={() => show("")}>
                Got it
              </button>
            </div>
          )}
          {modal === "Reset password" && (
            <AuthForm
              recover
              done={() => {
                history.replaceState(null, "", "/");
                show("");
              }}
            />
          )}
          {modal === "My account" && !user && (
            <>
              <div className="welcome">
                <p>Save stays and manage trips across devices.</p>
              </div>
              <AuthForm done={() => show("")} />
              <button className="hostLink" onClick={() => go("mylistings")}>
                Hosting a stay? <b>My Listings</b>
              </button>
            </>
          )}
          {(modal === "Menu" || (modal === "My account" && user)) && (
            <div className="choices">
              {user && (
                <div className="profile">
                  <span className="member">
                    {user.email?.[0].toUpperCase()}
                  </span>
                  <strong>{user.email}</strong>
                </div>
              )}
              {nav
                .filter(([, key]) => key !== "account" || !user)
                .map(([name, key, Icon]) => (
                  <button key={key} onClick={() => go(key)}>
                    <Icon />
                    {name}
                  </button>
                ))}
              <button onClick={() => go("map")}>
                <Compass />
                Map view
              </button>
              <button onClick={() => go("mylistings")}>
                <CircleUserRound />
                My Listings
              </button>
              <button onClick={() => open("How booking works")}>
                <CircleHelp />
                Booking help
              </button>
              <button onClick={() => go("console")}>
                <LayoutGrid />
                Console
              </button>
              {user && <SignOut done={() => show("")} />}
            </div>
          )}
          {modal === "Filters" && (
            <FilterForm
              value={filters}
              items={stays}
              base={eligible.filter(
                (s) =>
                  matchesPlace(s, place) && (!area || inArea(s.position, area)),
              )}
              long={long}
              apply={(next) => {
                setFilters(next);
                show("");
              }}
            />
          )}
          {modal === "Find a stay" && (
            <>
              <input
                autoFocus
                type="search"
                aria-label="Destination"
                placeholder="Search town or neighbourhood"
                value={place}
                onChange={(e) => {
                  clearArea();
                  where(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    if (dates[0] && !dates[1]) open("Search dates");
                    else go("results");
                  }
                }}
              />
              <div className="choices">
                {loaded && !offline && !stays.length && (
                  <GuideSuggestions query={place} open={open} />
                )}
                {suggestions(refine(eligible, long, filters), place).map(
                  ({ label, city, count: total }) => (
                    <button
                      key={label}
                      onClick={() => {
                        clearArea();
                        where(label);
                        open("Search dates");
                      }}
                    >
                      <span className="placeGlyph">
                        {city ? <MapPin size={18} /> : <Compass size={18} />}
                      </span>
                      <span>{label}</span>
                      <small>{count(total, "stay")}</small>
                    </button>
                  ),
                )}
              </div>
              <button className="datebox" onClick={() => open("Search dates")}>
                <span>{iso(dates)}</span>
                <span>{summary}</span>
              </button>
              <button
                className="primary full"
                disabled={!!dates[0] && !dates[1]}
                onClick={() => go("results")}
              >
                <Search />
                Search
              </button>
            </>
          )}
          {["Guests", "Choose dates", "Search dates"].includes(modal) && (
            <>
              {modal !== "Guests" && (
                <Dates
                  long={long}
                  value={dates}
                  set={when}
                  blocks={booking ? blocked(booking.id) : []}
                />
              )}
              <Guests
                value={guests}
                set={who}
                max={booking ? booking.guests : 8}
              />
              {booking && quote}
              {booking && clash && <p>These nights are taken</p>}
              {booking && guests > booking.guests && (
                <p>Up to {booking.guests} guests</p>
              )}
              <button
                className="primary full"
                disabled={booking ? !valid || offline : !!dates[0] && !dates[1]}
                onClick={() => (booking ? open("Your details") : go("results"))}
              >
                {booking ? "Continue" : "Search stays"}
              </button>
            </>
          )}
          {modal === "Photos" && (
            <div
              className="viewer"
              onTouchStart={(e) => {
                const first = e.touches[0];
                touch.current = e.touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
              }}
              onTouchCancel={() => { touch.current = null; }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const end = e.changedTouches[0];
                const delta = touch.current.x - end.clientX;
                if (Math.abs(delta) > Math.max(48, Math.abs(touch.current.y - end.clientY) * 1.4))
                  see(
                    (photo + Math.sign(delta) + photos.length) % photos.length,
                  );
                touch.current = null;
              }}
            >
              <Photo id={photos[photo]} alt={"Photo " + (photo + 1)} large />
              <button
                disabled={photos.length < 2}
                aria-label="Previous photo"
                className="round"
                onClick={() => see((photo + photos.length - 1) % photos.length)}
              >
                <ChevronLeft />
              </button>
              <button
                disabled={photos.length < 2}
                aria-label="Next photo"
                className="round"
                onClick={() => see((photo + 1) % photos.length)}
              >
                <ChevronRight />
              </button>
              <span>
                {photo + 1} / {photos.length}
              </span>
            </div>
          )}
          {modal === "Share stay" && stay && (
            <>
              <div className="sharePreview">
                <div>
                  <Photo id={stay.photo} alt={stay.name} />
                </div>
                <div>
                  <strong>{stay.name}</strong>
                  <small>
                    {stay.area}, {stay.city}
                  </small>
                </div>
              </div>
              <input
                readOnly
                aria-label="Stay link"
                value={shareLink}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="primary full"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareLink);
                    tell("Copied");
                  } catch {
                    tell("Select the link to copy");
                  }
                }}
              >
                <Copy />
                Copy link
              </button>
              {typeof navigator.share === "function" && (
                <button
                  className="outline full"
                  onClick={async () => {
                    try {
                      await navigator.share({
                        title: stay.name,
                        url: shareLink,
                      });
                    } catch (e) {
                      if (!(e instanceof Error && e.name === "AbortError"))
                        tell("Use Copy link to share this stay.");
                    }
                  }}
                >
                  <Share />
                  Share via device
                </button>
              )}
            </>
          )}
          {modal === "Your details" && quote}
          {modal === "Your details" && stay && (
            <Enquiry
              stay={stay}
              guests={guests}
              dates={dates}
              valid={valid}
              long={long}
              user={user}
              close={() => show("")}
              preview={() => {
                save({
                  trips: [
                    { id: stay.id, guests, dates, status: "Pending" },
                    ...trips,
                  ],
                });
                open("Sample enquiry");
              }}
            />
          )}
          {modal === "Sample enquiry" && (
            <>
              <p>{message}</p>
              <small>Sample stay. No message was sent.</small>
              <button className="primary full" onClick={() => go("trips")}>
                View trips
              </button>
            </>
          )}
          {notice && <p role="status">{notice}</p>}
        </Sheet>
      )}
    </>
  );
}
