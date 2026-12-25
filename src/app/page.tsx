"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  BookOpen,
  Clock,
  FolderSync,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { MangaCover } from "@/components/MangaCover";
import { AddSeriesModal } from "@/components/AddSeriesModal";
import { RelativeTime } from "@/components/RelativeTime";
import { useMangaStore } from "@/lib/store";
import {
  formatChapterNumber,
  READ_MODE_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
} from "@/lib/format";
import type { SeriesStatus } from "@/types/manga";

type SortKey = "lastRead" | "updated" | "title";

export default function LibraryPage() {
  const { hydrated, series, chapters, progress, isLiveMode } = useMangaStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SeriesStatus | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("lastRead");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Keyboard "/" focuses search bar quickly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    series.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [series]);

  const progressMap = useMemo(() => {
    return new Map(progress.map((p) => [p.seriesId, p]));
  }, [progress]);

  const chaptersBySeries = useMemo(() => {
    const map = new Map<string, typeof chapters>();
    for (const c of chapters) {
      const arr = map.get(c.seriesId) ?? [];
      arr.push(c);
      map.set(c.seriesId, arr);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => b.chapterNumber - a.chapterNumber);
    }
    return map;
  }, [chapters]);

  const continueItems = useMemo(() => {
    return [...progress]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
      .map((p) => {
        const s = series.find((item) => item.id === p.seriesId);
        const c = chapters.find((item) => item.id === p.chapterId);
        if (!s || !c) return null;
        return { progress: p, series: s, chapter: c };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 3);
  }, [progress, series, chapters]);

  const filteredSeries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = series.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (selectedTag !== "all" && !s.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${s.title} ${s.altTitle} ${s.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title, "th");
      if (sortBy === "updated") {
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      }
      const pa = progressMap.get(a.id)?.updatedAt ?? a.updatedAt;
      const pb = progressMap.get(b.id)?.updatedAt ?? b.updatedAt;
      return new Date(pb).getTime() - new Date(pa).getTime();
    });
  }, [series, search, statusFilter, selectedTag, sortBy, progressMap]);

  const totalPublishedChapters = useMemo(
    () => chapters.filter((c) => !c.isDraft).length,
    [chapters]
  );
  const totalDraftChapters = useMemo(
    () => chapters.filter((c) => c.isDraft).length,
    [chapters]
  );

  // Featured hero: latest continued reading OR spotlight latest updated series
  const featuredContinue = continueItems[0];
  const spotlightSeries = featuredContinue?.series ?? series[0];
  const spotlightChapters = spotlightSeries
    ? chaptersBySeries.get(spotlightSeries.id) ?? []
    : [];
  const spotlightLatest = spotlightChapters[0];
  const spotlightFirst = spotlightChapters[spotlightChapters.length - 1];

  return (
    <div className="min-h-screen pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Skeleton loading state (prevents flashing mock data!) */}
        {!hydrated ? (
          <div className="space-y-8">
            <div className="skeleton h-64 w-full rounded-3xl" />
            <div className="skeleton h-11 w-full rounded-xl" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-2.5">
                  <div className="skeleton aspect-[2/3] w-full rounded-2xl" />
                  <div className="skeleton h-4 w-4/5 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Spotlight / Continue Reading Hero */}
            {spotlightSeries ? (
              <section className="relative mb-9 overflow-hidden rounded-3xl border border-white/10 bg-[#10131c]/90 p-5 shadow-2xl shadow-black/40 sm:p-8">
                {/* Ambient blurred cover backdrop */}
                {spotlightSeries.coverImageUrl ? (
                  <div
                    className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-20 blur-3xl"
                    style={{
                      backgroundImage: `url(${spotlightSeries.coverImageUrl})`,
                    }}
                  />
                ) : (
                  <div
                    className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
                    style={{
                      backgroundColor: spotlightSeries.coverStyle.accent,
                    }}
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08090e]/92 via-[#0d1018]/80 to-[#0d1018]/45" />

                <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Link
                      href={`/series/${spotlightSeries.id}`}
                      className="group relative w-32 shrink-0 self-start transition-transform duration-300 hover:-translate-y-1 sm:w-36"
                    >
                      <MangaCover
                        series={spotlightSeries}
                        compact
                        hideOverlayTitle
                        className="shadow-2xl shadow-black/70"
                      />
                    </Link>

                    <div className="min-w-0 max-w-xl">
                      {featuredContinue ? (
                        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#f05252]/35 bg-[#f05252]/15 px-3 py-1 text-[11px] font-semibold text-[#ff9494]">
                          <Clock className="h-3 w-3" />
                          <span>อ่านต่อจากที่ค้างไว้</span>
                          <span className="text-white/40">•</span>
                          <RelativeTime
                            iso={featuredContinue.progress.updatedAt}
                          />
                        </div>
                      ) : (
                        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                          <Sparkles className="h-3 w-3" />
                          <span>เรื่องล่าสุดในคลัง</span>
                        </div>
                      )}

                      <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                        {spotlightSeries.title}
                      </h1>
                      {spotlightSeries.altTitle && (
                        <p className="mt-0.5 text-sm text-[#a6b0c3]">
                          {spotlightSeries.altTitle}
                        </p>
                      )}

                      {featuredContinue ? (
                        <div className="mt-3.5 max-w-sm">
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-medium text-[#e2e8f0]">
                              ตอนที่{" "}
                              {formatChapterNumber(
                                featuredContinue.chapter.chapterNumber
                              )}
                            </span>
                            <span className="font-mono text-[#98a2b3]">
                              หน้า {featuredContinue.progress.pageNumber} /{" "}
                              {featuredContinue.chapter.pageCount}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#f05252] to-[#ff7b7b] transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (featuredContinue.progress.pageNumber /
                                      Math.max(
                                        1,
                                        featuredContinue.chapter.pageCount
                                      )) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#cbd5e1]">
                          <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1">
                            {spotlightChapters.length} ตอนพร้อมอ่าน
                          </span>
                          <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1">
                            {READ_MODE_LABELS[spotlightSeries.defaultReadMode]}
                          </span>
                          {spotlightSeries.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-lg bg-white/[0.04] px-2 py-1 text-[#98a2b3]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-5 flex flex-wrap items-center gap-2.5">
                        {featuredContinue ? (
                          <Link
                            href={`/read/${featuredContinue.series.id}/${featuredContinue.chapter.id}?page=${featuredContinue.progress.pageNumber}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/30 transition hover:bg-[#e03e3e]"
                          >
                            <Play className="h-4 w-4 fill-current" />
                            อ่านต่อเลย
                          </Link>
                        ) : spotlightFirst ? (
                          <Link
                            href={`/read/${spotlightSeries.id}/${spotlightFirst.id}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/30 transition hover:bg-[#e03e3e]"
                          >
                            <BookOpen className="h-4 w-4" />
                            เริ่มอ่านตอนที่{" "}
                            {formatChapterNumber(spotlightFirst.chapterNumber)}
                          </Link>
                        ) : null}

                        {spotlightLatest &&
                          spotlightLatest.id !== spotlightFirst?.id && (
                            <Link
                              href={`/read/${spotlightSeries.id}/${spotlightLatest.id}`}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.07] px-4 py-2.5 text-sm font-medium text-white backdrop-blur transition hover:bg-white/[0.12]"
                            >
                              ตอนล่าสุด (
                              {formatChapterNumber(
                                spotlightLatest.chapterNumber
                              )}
                              )
                            </Link>
                          )}

                        <Link
                          href={`/series/${spotlightSeries.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#cbd5e1] transition hover:border-white/20 hover:text-white"
                        >
                          ดูทุกตอน
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Stats cluster */}
                  <div
                    className={`grid shrink-0 gap-2.5 md:w-64 ${
                      isLiveMode ? "grid-cols-3 md:grid-cols-2" : "grid-cols-2"
                    }`}
                  >
                    <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 text-center backdrop-blur">
                      <p className="text-2xl font-bold text-white">
                        {series.length}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                        เรื่องทั้งหมด
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 text-center backdrop-blur">
                      <p className="text-2xl font-bold text-emerald-300">
                        {totalPublishedChapters}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                        ตอนพร้อมอ่าน
                      </p>
                    </div>
                    {isLiveMode && totalDraftChapters > 0 && (
                      <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-3.5 text-center backdrop-blur md:col-span-2">
                        <p className="text-lg font-bold text-amber-300">
                          {totalDraftChapters} ตอนฉบับร่าง
                        </p>
                        <p className="text-[10px] text-amber-200/70">
                          เห็นเฉพาะเจ้าของคลัง
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Secondary recent reads */}
                {continueItems.length > 1 && (
                  <div className="relative mt-6 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-4 sm:grid-cols-2">
                    {continueItems.slice(1).map((item) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (item.progress.pageNumber /
                            Math.max(1, item.chapter.pageCount)) *
                            100
                        )
                      );
                      return (
                        <Link
                          key={item.series.id}
                          href={`/read/${item.series.id}/${item.chapter.id}?page=${item.progress.pageNumber}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 backdrop-blur transition hover:border-white/20 hover:bg-black/50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-white">
                              {item.series.title}
                            </p>
                            <p className="truncate text-xs text-[#98a2b3]">
                              ตอนที่{" "}
                              {formatChapterNumber(item.chapter.chapterNumber)}{" "}
                              • หน้า {item.progress.pageNumber}/
                              {item.chapter.pageCount}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-medium text-white">
                            {pct}%
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <section className="mb-8 rounded-3xl border border-white/10 bg-[#10131c] p-10 text-center">
                <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#f05252]" />
                <h1 className="text-xl font-bold text-white">
                  คลังยังว่างอยู่ครับ
                </h1>
                <p className="mt-1 text-sm text-[#98a2b3]">
                  {isLiveMode
                    ? "กดเพิ่มเรื่องใหม่ หรือนำเข้าไฟล์ CBZ / Sync จาก Google Drive ได้เลย"
                    : "ยังไม่มีเรื่องที่เผยแพร่ในขณะนี้"}
                </p>
              </section>
            )}

            {/* Refined Search & Filter Bar */}
            <section className="mb-6 space-y-3.5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-md">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาชื่อเรื่อง ชื่ออังกฤษ หรือแท็ก..."
                    className="w-full rounded-xl border border-white/10 bg-[#10131c]/90 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-[#667085] transition focus:border-[#f05252]/70 focus:bg-[#131722] focus:outline-none focus:ring-2 focus:ring-[#f05252]/20"
                  />
                  <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-[#667085] sm:inline">
                    /
                  </kbd>
                </div>

                {isLiveMode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/upload?tab=sync"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/15"
                    >
                      <FolderSync className="h-4 w-4" />
                      <span>Sync Drive</span>
                    </Link>
                    <Link
                      href="/upload"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#10131c] px-3.5 py-2.5 text-sm font-medium text-[#e2e8f0] transition hover:border-white/20 hover:text-white"
                    >
                      <Upload className="h-4 w-4" />
                      <span>อัปโหลดตอน</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setAddModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#f05252] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/25 transition hover:bg-[#e03e3e]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>เพิ่มเรื่องใหม่</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {(
                    [
                      { key: "all", label: "ทั้งหมด" },
                      { key: "ongoing", label: "กำลังแปล" },
                      { key: "completed", label: "จบแล้ว" },
                      { key: "hiatus", label: "ดองไว้" },
                    ] as const
                  ).map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setStatusFilter(tab.key)}
                        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? "border-[#f05252]/60 bg-[#f05252]/18 text-white shadow-sm"
                            : "border-white/[0.08] bg-white/[0.03] text-[#98a2b3] hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}

                  {allTags.length > 0 && (
                    <>
                      <div className="mx-1 h-4 w-px shrink-0 bg-white/10" />
                      <select
                        value={selectedTag}
                        onChange={(e) => setSelectedTag(e.target.value)}
                        aria-label="กรองตามแท็ก"
                        className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#cbd5e1] focus:border-[#f05252] focus:outline-none"
                      >
                        <option value="all" className="bg-[#10131c]">
                          ทุกแท็ก
                        </option>
                        {allTags.map((tag) => (
                          <option key={tag} value={tag} className="bg-[#10131c]">
                            #{tag}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2.5 self-end lg:self-auto">
                  <span className="text-xs text-[#667085]">
                    {filteredSeries.length} เรื่อง
                  </span>
                  <div className="relative flex items-center">
                    <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#667085]" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortKey)}
                      aria-label="เรียงลำดับ"
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] py-1.5 pl-8 pr-3 text-xs font-medium text-[#cbd5e1] focus:border-[#f05252] focus:outline-none"
                    >
                      <option value="lastRead" className="bg-[#10131c]">
                        อ่านล่าสุด
                      </option>
                      <option value="updated" className="bg-[#10131c]">
                        อัปเดตล่าสุด
                      </option>
                      <option value="title" className="bg-[#10131c]">
                        ชื่อ ก–ฮ / A–Z
                      </option>
                    </select>
                  </div>
                  <div className="flex items-center rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-label="มุมมองตาราง"
                      className={`rounded-lg p-1.5 transition ${
                        viewMode === "grid"
                          ? "bg-white/15 text-white"
                          : "text-[#667085] hover:text-white"
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      aria-label="มุมมองรายการ"
                      className={`rounded-lg p-1.5 transition ${
                        viewMode === "list"
                          ? "bg-white/15 text-white"
                          : "text-[#667085] hover:text-white"
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Series Grid / List */}
            {filteredSeries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#10131c]/60 px-6 py-16 text-center">
                <p className="text-base font-semibold text-white">
                  ไม่พบเรื่องที่ตรงกับการค้นหา
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setSelectedTag("all");
                  }}
                  className="mt-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-[#cbd5e1] hover:bg-white/10"
                >
                  ล้างตัวกรองทั้งหมด
                </button>
              </div>
            ) : viewMode === "grid" ? (
              <section className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {filteredSeries.map((item) => {
                  const itemChapters = chaptersBySeries.get(item.id) ?? [];
                  const latest = itemChapters[0];
                  const prog = progressMap.get(item.id);
                  const statusStyle = STATUS_COLORS[item.status];
                  const readCount = itemChapters.filter((c) => c.isRead).length;
                  const draftCount = itemChapters.filter((c) => c.isDraft).length;

                  return (
                    <Link
                      key={item.id}
                      href={`/series/${item.id}`}
                      className="group flex flex-col"
                    >
                      <div className="relative">
                        <MangaCover
                          series={item}
                          hideOverlayTitle
                          className="transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-2xl group-hover:shadow-black/70"
                        />

                        {/* Floating chapter count badge */}
                        {itemChapters.length > 0 && (
                          <span className="absolute left-2.5 top-2.5 rounded-lg border border-white/15 bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                            {itemChapters.length} ตอน
                          </span>
                        )}

                        {isLiveMode && draftCount > 0 && (
                          <span className="absolute right-2.5 top-2.5 rounded-lg border border-amber-400/40 bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-md">
                            ร่าง {draftCount}
                          </span>
                        )}

                        {/* Hover Read Pill */}
                        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-center opacity-0 transition-all duration-200 group-hover:opacity-100">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f05252] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xl shadow-black/50">
                            <Play className="h-3 w-3 fill-current" />
                            {prog ? "อ่านต่อ" : "เปิดอ่าน"}
                          </span>
                        </div>
                      </div>

                      {/* Clean metadata BELOW the cover */}
                      <div className="mt-3 px-0.5">
                        <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-white transition-colors group-hover:text-[#ff7b7b]">
                          {item.title}
                        </h2>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${statusStyle.text}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                            />
                            {STATUS_LABELS[item.status]}
                          </span>
                          <span className="truncate text-[11px] text-[#8a94a6]">
                            {latest
                              ? `ตอนที่ ${formatChapterNumber(latest.chapterNumber)}`
                              : "ยังไม่มีตอน"}
                          </span>
                        </div>

                        {isLiveMode && itemChapters.length > 0 && readCount > 0 && (
                          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-[#f05252]"
                              style={{
                                width: `${Math.round(
                                  (readCount / itemChapters.length) * 100
                                )}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </section>
            ) : (
              <section className="space-y-2.5">
                {filteredSeries.map((item) => {
                  const itemChapters = chaptersBySeries.get(item.id) ?? [];
                  const latest = itemChapters[0];
                  const statusStyle = STATUS_COLORS[item.status];
                  return (
                    <Link
                      key={item.id}
                      href={`/series/${item.id}`}
                      className="group flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#10131c]/90 p-3 transition hover:border-white/20 hover:bg-[#171b27]"
                    >
                      <div className="w-16 shrink-0">
                        <MangaCover series={item} compact hideOverlayTitle />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-sm font-bold text-white transition group-hover:text-[#ff7b7b] sm:text-base">
                            {item.title}
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                            />
                            {STATUS_LABELS[item.status]}
                          </span>
                        </div>
                        {item.altTitle && (
                          <p className="mt-0.5 truncate text-xs text-[#98a2b3]">
                            {item.altTitle}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-[#cbd5e1]">
                            {READ_MODE_LABELS[item.defaultReadMode]}
                          </span>
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#98a2b3]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="hidden shrink-0 text-right sm:block">
                        <p className="text-sm font-semibold text-white">
                          {latest
                            ? `ตอนที่ ${formatChapterNumber(latest.chapterNumber)}`
                            : "ยังไม่มีตอน"}
                        </p>
                        <p className="mt-0.5 text-xs text-[#8a94a6]">
                          <RelativeTime iso={item.updatedAt} />
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </section>
            )}
          </>
        )}

        <footer className="mt-16 flex flex-col items-center justify-between gap-2 border-t border-white/[0.07] pt-6 text-xs text-[#667085] sm:flex-row">
          <p>KuroShelf — คลังมังงะแปล</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="transition hover:text-[#cbd5e1]">
              Privacy Policy
            </Link>
            {isLiveMode && (
              <Link href="/settings" className="transition hover:text-[#cbd5e1]">
                การตั้งค่าระบบ
              </Link>
            )}
          </div>
        </footer>
      </main>

      <AddSeriesModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
      />
    </div>
  );
}
