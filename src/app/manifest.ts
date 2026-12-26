import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ael",
    short_name: "Ael",
    description: "Ringkas teks, dokumen, tautan, dan rekaman suara, lalu tanyakan isinya.",
    lang: "id",
    start_url: "/",
    display: "standalone",
    background_color: "#131314",
    theme_color: "#131314",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
