import Image from "next/image";
import { ArrowUpRight, MapPinned, Search } from "lucide-react";
import type { Bounds } from "@/lib/discovery";

const guides = [
  { name: "Diani Beach", image: 13, label: "The coast", areas: "Galu · Diani · Tiwi", tip: "Choose Galu for quieter mornings or central Diani for cafés and beach access. Ask your host about the walk to the water.", bounds: [-4.42,39.5,-4.23,39.63] },
  { name: "Nairobi", image: 0, label: "City living", areas: "Westlands · Kilimani · Karen", tip: "Stay in Westlands for dining, Kilimani for a central base or Karen for leafy streets. Check travel times at the hour you plan to leave.", bounds: [-1.42,36.64,-1.17,36.99] },
  { name: "Naivasha", image: 16, label: "Lake country", areas: "Kongoni · Moi South Lake · Karagita", tip: "Look along Moi South Lake Road for lake excursions or head towards Kongoni for a quieter retreat. Check the final stretch of road with your host.", bounds: [-0.91,36.19,-0.64,36.52] },
  { name: "Mombasa", image: 8, label: "Island & shores", areas: "Nyali · Bamburi · Shanzu", tip: "Choose Nyali for easy access to shops and restaurants or follow the coast north to Bamburi and Shanzu. Confirm beach access before booking.", bounds: [-4.1,39.59,-3.95,39.8] },
] satisfies { name: string; image: number; label: string; areas: string; tip: string; bounds: Bounds }[];

export function DestinationGuides({ open }: { open: (title: string) => void }) {
  return (
    <section className="destGuide" aria-labelledby="guide-heading">
      <div className="line">
        <h2 id="guide-heading">Explore Kenya</h2>
        <span>Destination guides</span>
      </div>
      <div className="guideGrid">
        {guides.map(({ name, image, label }) => (
          <button key={name} onClick={() => open(name)} aria-label={name + " guide"}>
            <Image src={"/stays/" + image + ".jpg"} alt="" fill sizes="(max-width: 660px) 46vw, 24vw" />
            <span>{label}</span>
            <strong>{name}</strong>
            <ArrowUpRight size={19} aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}

export function GuideSuggestions({ query, open }: {
  query: string;
  open: (title: string) => void;
}) {
  const matches = guides.filter(({ name, areas }) =>
    (name + " " + areas).toLowerCase().includes(query.trim().toLowerCase())
  );
  return matches.map(({ name, image }) => (
    <button key={name} onClick={() => open(name)}>
      <Image src={"/stays/" + image + ".jpg"} alt="" width={44} height={44} />
      <span>{name}</span>
      <small>Area guide</small>
    </button>
  ));
}

export function DestinationInfo({ title, explore, available }: {
  title: string;
  explore: (city: string, bounds?: Bounds) => void;
  available: boolean;
}) {
  const guide = guides.find(g => g.name === title);
  if (!guide) return null;
  return (
    <div className="guideInfo">
      <Image src={"/stays/" + guide.image + ".jpg"} alt="" width={540} height={260} />
      <h3>{guide.areas}</h3>
      <p>{guide.tip}</p>
      {available && <button className="primary full" onClick={() => explore(title)}><Search /> Explore stays</button>}
      <button className="outline full" onClick={() => explore(title, guide.bounds)}><MapPinned /> View area on map</button>
    </div>
  );
}
