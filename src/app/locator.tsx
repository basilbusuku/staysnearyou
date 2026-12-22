import { memo, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { Bounds } from "@/lib/discovery";
import L from "leaflet";
import { groupPins } from "@/lib/map-groups";
import { Stay, money } from "@/lib/stays";

type Props = {
  items: Stay[];
  long: boolean;
  nights?: number;
  pin?: [number, number];
  searchArea?: (area: Bounds) => void;
  bounds?: Bounds;
};

function Locator({ items, long, nights = 0, pin, searchArea, bounds }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<Bounds>();
  const initial = useRef(bounds);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const map = L.map(ref.current!, {
      scrollWheelZoom: false, preferCanvas: true,
      fadeAnimation: !reduced, zoomAnimation: !reduced, markerZoomAnimation: !reduced,
    });
    const tile = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
      updateWhenIdle: true,
      updateWhenZooming: false,
      keepBuffer: 1,
    }).addTo(map);
    tile.on("tileerror", () => {
      ref.current?.setAttribute("data-error", "Map tiles unavailable");
    });
    tile.on("tileload", () => ref.current?.removeAttribute("data-error"));
    const points = pin ? [pin] : items.map((s) => s.position);
    const area = initial.current;
    if (area)
      map.fitBounds(
        [
          [area[0], area[1]],
          [area[2], area[3]],
        ],
        { maxZoom: 19 },
      );
    else if (!points.length) map.setView([0.1, 37.9], 5);
    else
      map.fitBounds(L.latLngBounds(points), {
        maxZoom: pin ? 17 : 13,
        padding: [60, 60],
      });
    if (searchArea)
      map.on("moveend", () => {
        const b = map.getBounds();
        setPending([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]);
      });
    const pins = L.layerGroup().addTo(map);
    function renderPins() {
      pins.clearLayers();
      const groups = groupPins(points.map(point => map.project(point)));
      groups.forEach((group) => {
        const i = group[0];
        const s = items[i];
        const cluster = group.length > 1;
        const text = cluster
          ? group.length + " stays"
          : pin
            ? "Arrival"
            : money(long ? s.monthly : s.rate * (nights || 1));
        const shared =
          cluster &&
          (map.getZoom() >= 17 ||
            group.every((index) => L.latLng(points[index]).equals(points[i])));
        const marker = L.marker(points[i], {
          title: pin
            ? "Arrival"
            : shared
              ? "View " + text
              : cluster
                ? "Zoom to " + text
                : s.name,
          icon: L.divIcon({
            className: "marker",
            html: text,
            iconSize: [98, 34],
          }),
        }).addTo(pins);
        if (shared) {
          const list = document.createElement("div");
          list.className = "pinList";
          for (const index of group) {
            const item = items[index];
            const link = document.createElement("a");
            link.href = "#stay/" + item.id;
            link.textContent =
              item.name +
              " · " +
              money(long ? item.monthly : item.rate * (nights || 1));
            list.append(link);
          }
          marker.bindPopup(list);
          return;
        }
        if (cluster) {
          marker.on("click", () =>
            map.fitBounds(L.latLngBounds(group.map((index) => points[index])), {
              padding: [60, 60],
              maxZoom: 17,
            }),
          );
          return;
        }
        if (!pin) {
          L.circle(points[i], {
            radius: 700,
            color: "#00836f",
            weight: 1,
          }).addTo(pins);
          const link = document.createElement("a");
          link.href = "#stay/" + s.id;
          link.textContent = s.name + " ›";
          marker.bindPopup(link);
        }
      });
    }
    renderPins();
    map.on("zoomend", renderPins);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [items, long, pin, nights, searchArea]);
  const canvas = (
    <div
      ref={ref}
      className="locator"
      aria-label={pin ? "Arrival map" : "Approximate areas"}
    />
  );
  if (!searchArea) return canvas;
  return (
    <div className="areaMap">
      {canvas}
      {pending && (
        <button
          className="outline searchArea"
          onClick={() => {
            initial.current = pending;
            searchArea(pending);
            setPending(undefined);
          }}
        >
          <Search size={16} /> Search this area
        </button>
      )}
    </div>
  );
}

// Preserve the Leaflet viewport when a heart, dialog or result count changes.
export default memo(
  Locator,
  (a, b) =>
    a.long === b.long &&
    a.nights === b.nights &&
    a.pin === b.pin &&
    a.searchArea === b.searchArea &&
    a.items.length === b.items.length &&
    a.items.every((s, i) => {
      const next = b.items[i];
      return (
        s === next ||
        (s.id === next.id &&
          s.name === next.name &&
          s.rate === next.rate &&
          s.monthly === next.monthly &&
          s.position[0] === next.position[0] &&
          s.position[1] === next.position[1])
      );
    }),
);
