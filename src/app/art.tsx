import {
  Heart,
  MapPin,
  House,
  BriefcaseBusiness,
  ClipboardCheck,
  Waves,
} from "lucide-react";

export function Art({ type }: { type: string }) {
  const Glyph =
    (
      {
        saved: Heart,
        trips: BriefcaseBusiness,
        mylistings: House,
        console: ClipboardCheck,
        coast: Waves,
      } as Record<string, typeof Heart>
    )[type] ?? MapPin;
  return (
    <svg width="180" height="140" viewBox="0 0 180 140" fill="none" aria-hidden>
      <circle cx="90" cy="69" r="62" fill="#e8f6ee" />
      <circle cx="140" cy="38" r="18" fill="#ffcd84" />
      <path fill="#afdfcb" d="M6 104 53 59l26 22 34-32 61 55Z" />
      <path fill="#65b49b" d="M14 112q50-65 151 0Z" />
      <path stroke="#104b42" strokeWidth="2" d="M7 113h166M32 121h38m50 0h24" />
      <g transform="rotate(-10 90 66)">
        <rect x="53" y="32" width="76" height="77" rx="17" fill="#124c43" />
        <rect
          x="50"
          y="26"
          width="76"
          height="77"
          rx="17"
          fill="white"
          stroke="#124c43"
          strokeWidth="2"
        />
        <Glyph
          x="66"
          y="43"
          size={44}
          color="#124c43"
          fill="#ffad82"
          strokeWidth={1.5}
        />
      </g>
      <path
        d="M23 37h14m-7-7v14m115 38h12m-6-6v12"
        stroke="#104b42"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Mini({ i }: { i: number }) {
  return (
    <svg viewBox="0 0 50 48" width="44" height="44" aria-hidden>
      <defs>
        <linearGradient id={"sun" + i} x2="0.8" y2="1">
          <stop stopColor="#ffdf9d" />
          <stop offset="1" stopColor="#d65a33" />
        </linearGradient>
        <linearGradient id={"plant" + i} x2=".6" y2="1">
          <stop stopColor="#bbda75" />
          <stop offset="1" stopColor="#196151" />
        </linearGradient>
      </defs>
      <ellipse cx="25" cy="42" rx="21" ry="3" fill="#000" opacity=".1" />
      {i === 0 ? (
        <>
          <path d="M36 39V18" stroke="#956234" strokeWidth="3" />
          <ellipse cx="37" cy="15" rx="9" ry="13" fill="url(#plant0)" />
          <path d="M7 39V22l12-12 12 12v19Z" fill="#ffedcf" />
          <path d="M31 41V21l10-1v18Z" fill="#c99a75" />
          <path d="m2 23 16-16 12 1 15 14-15 2-12-12L6 25Z" fill="url(#sun0)" />
          <path fill="#67412a" d="m15 40 1-12h7v12M33 27h5v6h-5z" />
          <circle cx="9" cy="37" r="6" fill="url(#plant0)" />
        </>
      ) : i === 1 ? (
        <>
          <path d="M7 40V13L26 5v38Z" fill="#b2d8ed" />
          <path d="M26 5 39 12v27l-13 4Z" fill="#5483a0" />
          <path
            d="M6 14 26 5l14 7"
            stroke="#36475b"
            strokeWidth="3"
            fill="none"
          />
          {[0, 1, 2].map((j) => (
            <path
              key={j}
              d="M11 17l11-4m-11 10 11-3m-11 9 11-2m9-13 5 2m-5 5 5 2m-5 5 5 1"
              transform={"translate(" + j + " 0)"}
              stroke="#345469"
              strokeWidth="2"
            />
          ))}
          <path fill="#5b422c" d="M15 41v-8h7v9Z" />
          <ellipse cx="40" cy="31" rx="6" ry="10" fill="url(#plant1)" />
        </>
      ) : (
        <>
          <path
            d="m3 40 5-23 12 4 13-5 11 4 3 22-14-4-14 6Z"
            fill="#a5d597"
            stroke="#518663"
          />
          <path
            d="m4 32 15-3 13 4 13-6M19 43l1-22"
            stroke="white"
            strokeWidth="3"
            fill="none"
          />
          <path
            fill="url(#sun2)"
            d="M26 36Q5 16 17 6a13 13 0 0 1 18 0Q47 16 26 36"
          />
          <circle cx="26" cy="15" r="5" fill="white" />
        </>
      )}
    </svg>
  );
}
