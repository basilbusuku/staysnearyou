import L from "leaflet";
import { useEffect, useRef } from "react";
type Point = [number, number];
export default function Pin({
  point,
  onChange,
}: {
  point: Point | null;
  onChange: (p: Point) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const map = L.map(element.current!, { scrollWheelZoom: false }).setView(
      [0.2, 37.6],
      6,
    );
    instance.current = map;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on("click", ({ latlng }) => changed.current([latlng.lat, latlng.lng]));
    const obs = new ResizeObserver(() => map.invalidateSize());
    obs.observe(element.current!);
    return () => {
      obs.disconnect();
      map.remove();
      marker.current = null;
    };
  }, []);
  const lat = point?.[0],
    lng = point?.[1];
  useEffect(() => {
    const map = instance.current;
    if (!map || lat === undefined || lng === undefined) return;
    if (!marker.current) {
      const icon = L.divIcon({
        className: "entrance",
        html: "<span></span>",
        iconSize: [30, 30],
        iconAnchor: [15, 30],
      });
      marker.current = L.marker([lat, lng], {
        draggable: true,
        icon,
        title: "Entrance",
      }).addTo(map);
      marker.current.on("dragend", () => {
        const p = marker.current!.getLatLng();
        changed.current([p.lat, p.lng]);
      });
    }
    marker.current.setLatLng([lat, lng]);
    map.setView([lat, lng], Math.max(map.getZoom(), 16));
  }, [lat, lng]);
  return (
    <div
      className="locator"
      ref={element}
      aria-label="Select the property entrance"
    />
  );
}
