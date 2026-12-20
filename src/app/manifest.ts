import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crema Club",
    short_name: "Crema",
    description: "A photo and video feed, latte art camera and café map for coffee lovers.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6eedf",
    theme_color: "#f6eedf",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
