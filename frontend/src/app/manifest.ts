import type { MetadataRoute } from "next";

// Needed for the plain-file build.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Akhada Live",
    short_name: "Akhada Live",
    description: "Your home workout, called live like a cricket match, in your language.",
    start_url: "/today",
    display: "standalone",
    background_color: "#f6e7d3",
    theme_color: "#f6e7d3",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
