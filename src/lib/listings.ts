import { createClient } from "./supabase/client";
import type { Stay, Range } from "./stays";

export type Listing = {
  id: number;
  name: string;
  kind: string;
  city: string;
  area: string;
  description: string;
  host: string;
  phone: string;
  rules: string;
  guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  lat: number | null;
  lng: number | null;
  rate: number | null;
  monthly: number | null;
  amenities: string[];
  photos: string[];
  published: boolean;
  review: "draft" | "pending" | "approved" | "rejected";
  review_note: string;
  feed: string;
  synced_at: string | null;
  sync_error: string | null;
  blocks: Range[];
  updated_at: string;
};
export const bucket = "stay-photos";
export async function signPhotos(paths: string[]) {
  if (!paths.length) return {};
  const { data, error } = await createClient()
    .storage.from(bucket)
    .createSignedUrls(paths, 3600);
  if (error) throw error;
  return Object.fromEntries(
    data.filter((p) => p.signedUrl).map((p) => [p.path, p.signedUrl]),
  ) as Record<string, string>;
}

// Reuse signed public catalogue URLs across focus refreshes. Never persist them.
const catalogPhotos = new Map<string, { url: string; expires: number }>();

export async function fetchCatalog(): Promise<Stay[]> {
  const { data, error } = await createClient().rpc("catalog");
  if (error) throw error;
  const listings = data as Stay[];
  const paths = new Set(listings.flatMap(l => l.photos ?? []));
  const now = Date.now();
  for (const [path, entry] of catalogPhotos) {
    if (!paths.has(path) || entry.expires <= now) catalogPhotos.delete(path);
  }
  const urls = new Map(catalogPhotos);
  const signed = await signPhotos([...paths].filter(path => !urls.has(path)));
  for (const [path, url] of Object.entries(signed))
    urls.set(path, { url, expires: now + 45 * 60_000 });
  for (const [path, entry] of urls) catalogPhotos.set(path, entry);
  return listings.flatMap((item) => {
    const photos = (item.photos ?? [])
      .map((path) => urls.get(path)?.url)
      .filter((url): url is string => !!url);
    return photos.length
      ? [
          {
            ...item,
            photo: photos[0],
            live: true,
            photos,
            rating: 0,
            rate: item.rate ?? 0,
            monthly: item.monthly ?? 0,
          },
        ]
      : [];
  });
}

export function issue(l: Listing, step: number) {
  switch (step) {
    case 0:
      if (l.name.trim().length < 3) return "Give your stay a name.";
      if (!l.host.trim()) return "Enter your host name.";
      if (!/^254[17]\d{8}$/.test(l.phone))
        return "Use a Kenyan WhatsApp number, such as 0712 345 678.";
      if (l.description.trim().length < 15)
        return "Add a description of at least 15 characters.";
      break;
    case 1:
      if (!l.area.trim() || !l.city.trim())
        return "Enter the town and neighbourhood.";
      if (
        l.lat === null ||
        l.lng === null ||
        l.lat < -4.8 ||
        l.lat > 5.1 ||
        l.lng < 33.8 ||
        l.lng > 42
      )
        return "Place your pin in Kenya.";
      break;
    case 2:
      if (!l.photos.length) return "Add a cover photo.";
      break;
    case 4:
      if (!l.rate && !l.monthly) return "Enter at least one rate.";
      if (
        [l.rate, l.monthly].some(
          (n) => n !== null && (!Number.isSafeInteger(n) || n <= 0),
        ) ||
        (l.rate ?? 0) > 10000000 ||
        (l.monthly ?? 0) > 100000000
      )
        return "Enter a valid whole number in KSh.";
      break;
    case 5:
      if (l.feed && (!l.synced_at || l.sync_error))
        return "Sync your calendar or remove its link.";
      break;
  }
  return "";
}

export async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw Error("Use a JPG, PNG or WebP under 20 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw Error("Unable to prepare this photo.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error("Try a different image.")),
      "image/jpeg",
      0.85,
    ),
  );
}
