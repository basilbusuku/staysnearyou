import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "./service-worker";
import "@fontsource-variable/dm-sans";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "StaysNearYou",
  description: "Explore short and monthly stays across Kenya. Search by neighbourhood, compare prices in KSh and enquire directly with hosts.",
  appleWebApp: { capable: true, title: "StaysNearYou" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
