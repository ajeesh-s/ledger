import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// Lets people "Add to Home Screen" with a proper name, icon and colours.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Free money helper`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    categories: ["finance", "productivity", "lifestyle"],
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#faf8f7",
    theme_color: "#6a2331",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
