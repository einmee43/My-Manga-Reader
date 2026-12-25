import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import { MangaStoreProvider } from "@/lib/store";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KuroShelf — คลังมังงะแปลส่วนตัว",
  description:
    "เว็บอ่านและจัดการมังงะแปลส่วนตัว เชื่อมต่อ Supabase และ Google Drive 5 TB",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#08090e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="th"
      className={`${notoSansThai.variable} ${plusJakartaSans.variable} dark`}
    >
      <body className="min-h-screen bg-[#0b0d12] text-[#f4f5f8] antialiased selection:bg-[#f05252]/30 selection:text-white">
        <MangaStoreProvider>{children}</MangaStoreProvider>
      </body>
    </html>
  );
}
