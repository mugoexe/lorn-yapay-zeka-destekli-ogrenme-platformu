import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LORN V3 — Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu",
    short_name: "LORN V3",
    description:
      "Quizlet aktif hatırlama ve SM-2 aralıklı tekrar ekosistemi ile Google NotebookLM kaynak atıflı PDF sentez stüdyosu.",
    start_url: "/library",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#14161B",
    theme_color: "#14161B",
    lang: "tr",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/lorn-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/lorn-icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}

