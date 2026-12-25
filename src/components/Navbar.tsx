"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Cloud,
  Library,
  LogIn,
  Settings,
  Upload,
} from "lucide-react";
import { useMangaStore } from "@/lib/store";

const NAV_ITEMS = [
  { href: "/", label: "คลังเรื่อง", icon: Library },
  { href: "/upload", label: "อัปโหลด / Sync", icon: Upload },
  { href: "/settings", label: "ตั้งค่า", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const { isLiveMode, isPublicCatalog, userEmail } = useMangaStore();
  const visibleNavItems = isLiveMode
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.href === "/");

  return (
    <header className="sticky top-0 z-40 border-b border-[#23293a]/90 bg-[#0b0d12]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f05252] text-white shadow-lg shadow-[#f05252]/25 transition-transform group-hover:scale-105">
              <BookOpen className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <div className="leading-tight">
              <span className="block text-[15px] font-bold tracking-tight text-white">
                KuroShelf
              </span>
              <span className="hidden text-[11px] text-[#98a2b3] sm:block">
                Personal Manga Vault
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/series")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#181c28] text-white"
                      : "text-[#98a2b3] hover:bg-[#12151e] hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {isLiveMode ? (
            <Link
              href="/settings"
              className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:flex"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>Live • Drive 5 TB</span>
            </Link>
          ) : (
            isPublicCatalog && (
              <span className="hidden items-center gap-1.5 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 sm:flex">
                <BookOpen className="h-3.5 w-3.5" />
                <span>อ่านฟรี • Read-Only</span>
              </span>
            )
          )}
          <Link
            href={isLiveMode ? "/settings" : "/login"}
            className="flex items-center gap-1.5 rounded-lg border border-[#23293a] bg-[#12151e] px-3 py-2 text-xs font-medium text-[#d0d5dd] transition hover:border-[#343d54] hover:text-white"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span className="hidden max-w-[120px] truncate sm:inline">
              {isLiveMode ? userEmail || "บัญชี" : "เจ้าของคลัง"}
            </span>
          </Link>
        </div>
      </div>

      {/* Compact mobile nav bar (only shown when owner has multiple nav items) */}
      {visibleNavItems.length > 1 && (
        <nav className="flex items-center gap-1 border-t border-[#23293a]/70 px-3 py-2 md:hidden">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/series")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#181c28] text-white"
                    : "text-[#98a2b3] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
