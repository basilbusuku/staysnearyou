import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StaysNearYou",
    short_name: "StaysNearYou",
    description: "Discover places to stay near you.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf7ee",
    theme_color: "#faf7ee",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
