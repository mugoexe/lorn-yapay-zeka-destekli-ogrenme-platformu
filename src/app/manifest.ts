import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LORN — Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu",
    short_name: "LORN",
    description:
      "Quizlet aktif hatırlama ve SM-2 aralıklı tekrar ekosistemi ile Google NotebookLM kaynak atıflı PDF sentez stüdyosu.",
    start_url: "/library",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0A092D",
    theme_color: "#0A092D",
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

