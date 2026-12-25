"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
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
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#08090e]/78 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-7">
            <Link href="/" className="group flex items-center gap-2.5">
              <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#090b10] shadow-lg shadow-[#f05252]/15 transition-transform duration-200 group-hover:scale-105 group-hover:border-[#f05252]/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/kuroshelf-logo.png"
                  alt="KuroShelf"
                  className="h-7 w-7 object-contain drop-shadow-[0_0_6px_rgba(255,255,255,0.35)]"
                />
              </span>
              <div className="leading-tight">
                <span className="block text-[15px] font-bold tracking-tight text-white">
                  KuroShelf
                </span>
                <span className="hidden text-[11px] text-[#8a94a6] sm:block">
                  คลังมังงะแปล
                </span>
              </div>
            </Link>

            {visibleNavItems.length > 1 && (
              <nav className="hidden items-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1 md:flex">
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
                      className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
                        active
                          ? "bg-white/[0.1] text-white shadow-sm"
                          : "text-[#98a2b3] hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {isLiveMode ? (
              <Link
                href="/settings"
                className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                <Cloud className="h-3.5 w-3.5" />
                <span>Drive 5 TB</span>
              </Link>
            ) : (
              isPublicCatalog && (
                <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#cbd5e1] sm:flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                  <span>อ่านได้ฟรี</span>
                </span>
              )
            )}

            <Link
              href={isLiveMode ? "/settings" : "/login"}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#e2e8f0] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden max-w-[130px] truncate sm:inline">
                {isLiveMode ? userEmail || "บัญชี" : "เจ้าของคลัง"}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile floating bottom tab bar for owner */}
      {visibleNavItems.length > 1 && (
        <nav className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-2xl border border-white/12 bg-[#10131c]/90 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl md:hidden">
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
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-medium transition ${
                  active
                    ? "bg-[#f05252] text-white shadow-lg shadow-[#f05252]/30"
                    : "text-[#98a2b3] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
