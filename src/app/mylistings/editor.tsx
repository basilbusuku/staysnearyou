import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  Wifi,
  Car,
  Utensils,
  BriefcaseBusiness,
  Waves,
  Fan,
  Tv,
  WashingMachine,
  ShieldCheck,
  Dumbbell,
  TreePalm,
  PawPrint,
  Check,
  ArrowLeft,
  ImagePlus,
  LocateFixed,
  Trash2,
  RefreshCw,
  CalendarDays,
} from "lucide-react";
import { Listing, signPhotos, compress, bucket, issue } from "@/lib/listings";
import { money } from "@/lib/stays";
import { createClient } from "@/lib/supabase/client";
const Pin = dynamic(() => import("./pin"), { ssr: false });
const stages = [
  "Basics",
  "Location",
  "Photos",
  "Amenities",
  "Pricing",
  "Calendar",
  "Review",
];
const titles = [
  "Tell us about your stay",
  "Where’s the entrance?",
  "Show guests around",
  "What do you offer?",
  "Set your rates",
  "Keep dates up to date",
  "Ready for guests?",
];
const extras = [
  ["Wi-Fi", Wifi],
  ["Kitchen", Utensils],
  ["Free parking", Car],
  ["Workspace", BriefcaseBusiness],
  ["Pool", Waves],
  ["Air conditioning", Fan],
  ["TV", Tv],
  ["Washing machine", WashingMachine],
  ["Security", ShieldCheck],
  ["Gym", Dumbbell],
  ["Garden", TreePalm],
  ["Pets allowed", PawPrint],
] as const;

export default function Editor({
  initial,
  close,
}: {
  initial: Listing;
  close: () => void;
}) {
  const [l, set] = useState(initial);
  const saved = useRef(initial);
  const [step, go] = useState(0);
  const [busy, wait] = useState(false);
  const [note, tell] = useState("");
  const [urls, images] = useState<Record<string, string>>({});
  const [phone, format] = useState(initial.phone);
  const upload = useRef<HTMLInputElement>(null);
  function patch(values: Partial<Listing>) {
    set((old) => ({ ...old, ...values }));
    tell("");
  }
  useEffect(() => {
    signPhotos(initial.photos)
      .then(images)
      .catch(() => tell("Could not load photos."));
  }, [initial]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (busy || l !== saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, l]);
  async function persist(item: Listing) {
    const {
      name,
      host,
      phone,
      city,
      area,
      lat,
      lng,
      kind,
      description,
      rules,
      guests,
      beds,
      bedrooms,
      baths,
      rate,
      monthly,
      photos,
      amenities,
      feed,
    } = item;
    const { data, error } = await createClient()
      .from("listings")
      .update({
        name,
        host,
        phone,
        city,
        area,
        lat,
        lng,
        kind,
        description,
        rules,
        guests,
        beds,
        bedrooms,
        baths,
        rate,
        monthly,
        photos,
        amenities,
        feed,
      })
      .eq("id", item.id)
      .select()
      .single();
    if (error)
      throw Error(
        error.code === "23514"
          ? "Check your rates, pin and required fields before saving."
          : error.message,
      );
    set(data);
    saved.current = data;
    return data as Listing;
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  async function sync(file?: File) {
    if (file && file.size > 1000000)
      throw Error("Choose an iCal file under 1 MB.");
    const row = await persist(l);
    if (!row.feed && !file) return;
    const db = createClient();
    const { data, error } = await db.functions.invoke("sync-calendar", {
      body: { id: l.id, calendar: file ? await file.text() : undefined },
    });
    if (error) throw Error("Calendar unavailable. Check the link and retry.");
    const result = await db.from("listings").select().eq("id", l.id).single();
    if (result.error) throw result.error;
    saved.current = result.data;
    set(result.data);
    if (!data?.ok)
      throw Error(
        result.data.sync_error ||
          "Use an iCal file with individual overnight events.",
      );
  }
  async function next(target: number) {
    if (target > step) {
      const reason = issue(l, step);
      if (reason) {
        tell(reason);
        return;
      }
    }
    if (target === stages.length) {
      for (let i = 0; i < step; i++) {
        const reason = issue(l, i);
        if (reason) {
          go(i);
          tell(reason);
          return;
        }
      }
      const row = l === saved.current ? l : await persist(l);
      if (row.review !== "approved" && row.review !== "pending") {
        const { error } = await createClient().rpc("submit_listing", {
          property_id: row.id,
        });
        if (error) throw Error(error.message);
      }
      close();
      return;
    }
    if (l !== saved.current) await persist(l);
    if (target < 0) {
      close();
      return;
    }
    go(target);
    window.scrollTo(0, 0);
  }
  async function addPhotos(files: File[]) {
    if (files.length + l.photos.length > 16)
      throw Error("Choose up to 16 photos in total.");
    const storage = createClient().storage.from(bucket);
    let row = l;
    for (const file of files) {
      const name = l.id + "/" + crypto.randomUUID() + ".jpg";
      const image = await compress(file);
      const { error } = await storage.upload(name, image, {
        contentType: "image/jpeg",
      });
      if (error) throw error;
      try {
        row = await persist({ ...row, photos: [...row.photos, name] });
      } catch (e) {
        await storage.remove([name]);
        throw e;
      }
      const signed = await signPhotos([name]);
      images((old) => ({ ...old, ...signed }));
    }
  }
  function pin([lat, lng]: [number, number]) {
    patch({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) });
  }
  function locate() {
    if (!navigator.geolocation) return tell("Tap the map to place your pin.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => pin([coords.latitude, coords.longitude]),
      () => tell("Location unavailable. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  function text(
    key: "name" | "host" | "city" | "area" | "description" | "rules",
    label: string,
    placeholder: string,
    maxLength: number,
  ) {
    const props = {
      placeholder,
      maxLength,
      value: l[key],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => patch({ [key]: e.target.value }),
    };
    return (
      <label>
        {label}
        {maxLength > 100 ? (
          <textarea rows={4} {...props} />
        ) : (
          <input {...props} />
        )}
      </label>
    );
  }
  const hero = l.photos[0];
  return (
    <div className="builder">
      <div className="line heading">
        <h1>{initial.name ? "Edit listing" : "New listing"}</h1>
        <button
          className="outline"
          disabled={busy}
          onClick={() => run(() => next(-1))}
        >
          Save and exit
        </button>
      </div>
      {l.review_note && (
        <p className="reviewNote">Review feedback · {l.review_note}</p>
      )}
      {(l.published || l.review === "pending") && (
        <p className="reviewNote">
          Saving changes returns this stay to draft. Submit it again for review.
        </p>
      )}
      <div className="steps">
        {stages.map((name, i) => (
          <button
            key={name}
            disabled={busy || i > step}
            onClick={() => run(() => next(i))}
            aria-current={i === step ? "step" : undefined}
            className={i <= step ? "passed" : ""}
          >
            {name}
          </button>
        ))}
      </div>
      <fieldset disabled={busy}>
        <small>
          Step {step + 1} of {stages.length}
        </small>
        <h2>{titles[step]}</h2>
        {step === 0 && (
          <>
            {text("name", "Listing title", "Sunlit loft in Kilimani", 85)}
            <div className="pair">
              <label>
                Property type
                <select
                  value={l.kind}
                  onChange={(e) => patch({ kind: e.target.value })}
                >
                  {[
                    "Apartment",
                    "Studio",
                    "House",
                    "Villa",
                    "Cottage",
                    "Cabin",
                    "Loft",
                    "Suite",
                    "Guesthouse",
                    "Room",
                    "Hotel",
                    "Serviced apartment",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {text("host", "Host name", "First name or business", 50)}
            </div>
            <label>
              Public WhatsApp number
              <input
                type="tel"
                value={phone}
                maxLength={20}
                placeholder="0712 345 678"
                onChange={(e) => {
                  format(e.target.value);
                  patch({
                    phone: e.target.value
                      .replace(/\D/g, "")
                      .replace(/^0/, "254"),
                  });
                }}
              />
            </label>
            {text(
              "description",
              "About this place",
              "What will guests enjoy?",
              2000,
            )}
            {text(
              "rules",
              "House rules (optional)",
              "Check-in times, pets, quiet hours",
              600,
            )}
            <div className="pair">
              {(["guests", "bedrooms", "beds", "baths"] as const).map((k) => (
                <label key={k}>
                  {k[0].toUpperCase() + k.slice(1)}
                  <select
                    value={l[k]}
                    onChange={(e) => patch({ [k]: Number(e.target.value) })}
                  >
                    {Array.from(
                      {
                        length: k === "bedrooms" ? 25 : k === "baths" ? 24 : 32,
                      },
                      (_, i) => (
                        <option key={i}>
                          {i + (k === "bedrooms" ? 0 : 1)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <div className="pair">
              {text("city", "Town or city", "Nairobi", 60)}
              {text("area", "Neighbourhood", "Kilimani", 60)}
            </div>
            <div className="line">
              <small>Only the area is public.</small>
              <button className="outline" onClick={locate}>
                <LocateFixed />
                Use GPS
              </button>
            </div>
            <Pin
              point={l.lat !== null && l.lng !== null ? [l.lat, l.lng] : null}
              onChange={pin}
            />
            <p>Tap the map or drag the pin to your entrance.</p>
            <div className="pair">
              {(["lat", "lng"] as const).map((k) => (
                <label key={k}>
                  {k === "lat" ? "Latitude" : "Longitude"}
                  <input
                    type="number"
                    step="any"
                    value={l[k] ?? ""}
                    onChange={(e) =>
                      patch({
                        [k]:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <input
              ref={upload}
              hidden
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void run(() => addPhotos(files));
              }}
            />
            <button
              className="drop"
              onClick={() => upload.current?.click()}
              disabled={l.photos.length >= 16}
            >
              <ImagePlus size={32} />
              Add photos
              <small>{l.photos.length} of 16 · JPG, PNG or WebP</small>
            </button>
            <div className="uploads">
              {l.photos.map((p, i) => (
                <div key={p}>
                  <div className="cover">
                    {urls[p] && (
                      <Image
                        src={urls[p]}
                        alt={"Property photo " + (i + 1)}
                        fill
                        unoptimized
                      />
                    )}
                  </div>
                  <div className="line">
                    <button
                      disabled={!i}
                      className="link"
                      onClick={() =>
                        patch({
                          photos: [p, ...l.photos.filter((v) => v !== p)],
                        })
                      }
                    >
                      {i ? "Make cover" : "Cover"}
                    </button>
                    <button
                      className="round"
                      aria-label="Remove photo"
                      disabled={l.published && l.photos.length === 1}
                      onClick={() =>
                        run(async () => {
                          await persist({
                            ...l,
                            photos: l.photos.filter((v) => v !== p),
                          });
                          const { error } = await createClient()
                            .storage.from(bucket)
                            .remove([p]);
                          if (error) throw error;
                        })
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {step === 3 && (
          <div className="extras">
            {extras.map(([label, Icon]) => {
              const on = l.amenities.includes(label);
              return (
                <button
                  key={label}
                  aria-pressed={on}
                  onClick={() =>
                    patch({
                      amenities: on
                        ? l.amenities.filter((a) => a !== label)
                        : [...l.amenities, label],
                    })
                  }
                >
                  <Icon />
                  {label}
                  {on && <Check size={17} />}
                </button>
              );
            })}
          </div>
        )}
        {step === 4 && (
          <>
            <p>Add a nightly rate, monthly rate or both.</p>
            {(["rate", "monthly"] as const).map((k) => (
              <label key={k}>
                {k === "rate" ? "Per night" : "Per month"} · KSh
                <input
                  inputMode="numeric"
                  type="number"
                  min="1"
                  value={l[k] ?? ""}
                  placeholder={k === "rate" ? "4,500" : "85,000"}
                  onChange={(e) =>
                    patch({
                      [k]: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
            ))}
            <small>
              Monthly stays start at 28 nights. Guests pay you directly.
            </small>
          </>
        )}
        {step === 5 && (
          <>
            <label>
              iCal link (optional)
              <input
                type="url"
                disabled={l.published}
                autoComplete="off"
                placeholder="https://www.airbnb.com/calendar/ical/…"
                value={l.feed}
                onChange={(e) =>
                  patch({
                    feed: e.target.value.trim(),
                    synced_at: null,
                    sync_error: null,
                  })
                }
              />
            </label>
            <p>
              Import overnight reservations from Airbnb, Booking.com, Vrbo or
              Google Calendar every 15 minutes. Recurring events aren’t
              supported.
            </p>
            {l.published && (
              <small>Unpublish before changing a calendar link.</small>
            )}
            <button
              className="outline full"
              disabled={!l.feed}
              onClick={() => run(() => sync())}
            >
              <RefreshCw />
              Sync now
            </button>
            {!l.feed && (
              <label>
                Or import a one-time snapshot
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void run(() => sync(file));
                  }}
                />
                <small>
                  Replaces the previous snapshot. Files don’t refresh
                  automatically.
                </small>
              </label>
            )}
            {l.synced_at && (
              <div className="syncInfo">
                <CalendarDays /> {l.blocks.length} blocked periods ·{" "}
                {new Date(l.synced_at).toLocaleString("en-KE")}
              </div>
            )}
            {l.feed && l.sync_error && <p role="alert">{l.sync_error}</p>}
            {l.blocks.slice(0, 12).map(([from, to], i) => (
              <p key={i}>
                {from} to {to}
              </p>
            ))}
          </>
        )}
        {step === 6 && (
          <>
            <div className="cover review">
              {urls[hero] && (
                <Image src={urls[hero]} alt={l.name} fill unoptimized />
              )}
            </div>
            <h2>{l.name}</h2>
            <p>
              {l.area}, {l.city} · {l.guests} guests
            </p>
            <strong>
              {[
                l.rate && money(l.rate) + " / night",
                l.monthly && money(l.monthly) + " / month",
              ]
                .filter(Boolean)
                .join(" · ")}
            </strong>
            <p>{l.description}</p>
            <p>{l.amenities.join(" · ")}</p>
            <small>
              Guests see {l.host}. Your WhatsApp number stays private on the listing.
            </small>
          </>
        )}
      </fieldset>
      <div className="stepActions">
        {note && <p role="alert">{note}</p>}
        <div className="line">
          <button
            className="outline"
            disabled={busy}
            onClick={() => (step === 0 ? close() : run(() => next(step - 1)))}
          >
            <ArrowLeft />
            {step ? "Back" : "Exit"}
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() => run(() => next(step + 1))}
          >
            {busy
              ? "Working…"
              : step === 6
                ? l.published || l.review === "pending"
                  ? "Finish"
                  : "Submit for review"
                : "Continue"}
            {step === 6 && <Check />}
          </button>
        </div>
      </div>
    </div>
  );
}
