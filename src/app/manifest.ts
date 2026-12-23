import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Minhas Finanças",
    short_name: "Finanças",
    description: "Controle simples de receitas e despesas.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f1",
    theme_color: "#14594a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
