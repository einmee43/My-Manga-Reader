import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KuroShelf — คลังมังงะแปล",
    short_name: "KuroShelf",
    description: "เว็บอ่านและจัดการมังงะแปลส่วนตัว",
    start_url: "/",
    display: "standalone",
    background_color: "#08090e",
    theme_color: "#08090e",
    icons: [
      {
        src: "/kuroshelf-logo-badge.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
