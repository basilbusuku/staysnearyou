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
    <svg
      aria-hidden
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {i === 0 ? (
        <>
          <path d="M2 15 16 4l14 11M6 12v15h20V12M12 27v-8a4 4 0 0 1 8 0v8" />
          <circle cx="16" cy="10.5" r="1.6" fill="#bd8642" stroke="none" />
        </>
      ) : i === 1 ? (
        <>
          <path d="M3 28h26M6 28V7l13-4v25M19 12l7 2v14M10 28v-5h5v5M22.5 18v2m0 3v1" />
          <path stroke="#b58243" d="M10 11h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1" />
        </>
      ) : (
        <>
          <path d="m10 14-7 3v12l9-3 8 3 9-3V14l-5 2M12 22v4m8-4v7" />
          <path d="M23 10c0 5-7 11-7 11S9 15 9 10a7 7 0 0 1 14 0Z" />
          <circle cx="16" cy="10" r="2.6" fill="#bd8642" stroke="none" />
        </>
      )}
    </svg>
  );
}
