"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  BookOpen,
  Clock,
  FolderSync,
  LayoutGrid,
  List,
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
  const { series, chapters, progress, isLiveMode } = useMangaStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SeriesStatus | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("lastRead");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    series.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [series]);

  const progressMap = useMemo(() => {
    return new Map(progress.map((p) => [p.seriesId, p]));
  }, [progress]);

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

  const featured = continueItems[0];

  return (
    <div className="min-h-screen bg-[#0b0d12]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Hero / Continue Reading banner */}
        {featured ? (
          <section className="relative mb-8 overflow-hidden rounded-3xl border border-[#23293a] bg-[#12151e] p-5 sm:p-7">
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
              style={{ backgroundColor: featured.series.coverStyle.accent }}
            />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-5">
                <Link
                  href={`/series/${featured.series.id}`}
                  className="hidden w-28 shrink-0 transition hover:scale-[1.03] sm:block"
                >
                  <MangaCover series={featured.series} compact />
                </Link>
                <div className="min-w-0">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#f05252]/30 bg-[#f05252]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ff8686]">
                    <Clock className="h-3 w-3" />
                    อ่านต่อจากที่ค้างไว้ •{" "}
                    <RelativeTime iso={featured.progress.updatedAt} />
                  </div>
                  <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-3xl">
                    {featured.series.title}
                  </h1>
                  <p className="mt-1 text-sm text-[#98a2b3]">
                    ตอนที่ {formatChapterNumber(featured.chapter.chapterNumber)}
                    {featured.chapter.title
                      ? ` — ${featured.chapter.title}`
                      : ""}
                  </p>

                  <div className="mt-3 flex max-w-sm items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#23293a]">
                      <div
                        className="h-full rounded-full bg-[#f05252] transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (featured.progress.pageNumber /
                                Math.max(1, featured.chapter.pageCount)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#d0d5dd]">
                      หน้า {featured.progress.pageNumber} /{" "}
                      {featured.chapter.pageCount}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/read/${featured.series.id}/${featured.chapter.id}?page=${featured.progress.pageNumber}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/25 transition hover:bg-[#e03e3e]"
                    >
                      <BookOpen className="h-4 w-4" />
                      อ่านต่อเลย
                    </Link>
                    <Link
                      href={`/series/${featured.series.id}`}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#2a3246] bg-[#181c28] px-4 py-2.5 text-sm font-medium text-[#e4e7ec] transition hover:border-[#3c4661]"
                    >
                      ดูรายการตอน
                    </Link>
                  </div>
                </div>
              </div>

              {/* Quick Library Stats */}
              <div
                className={`grid gap-2.5 md:w-72 ${
                  isLiveMode ? "grid-cols-3" : "grid-cols-2"
                }`}
              >
                <div className="rounded-2xl border border-[#23293a] bg-[#0b0d12]/80 p-3.5 text-center">
                  <p className="text-xl font-bold text-white">{series.length}</p>
                  <p className="mt-0.5 text-[11px] text-[#98a2b3]">เรื่องทั้งหมด</p>
                </div>
                <div className="rounded-2xl border border-[#23293a] bg-[#0b0d12]/80 p-3.5 text-center">
                  <p className="text-xl font-bold text-emerald-300">
                    {totalPublishedChapters}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#98a2b3]">ตอนพร้อมอ่าน</p>
                </div>
                {isLiveMode && (
                  <div className="rounded-2xl border border-[#23293a] bg-[#0b0d12]/80 p-3.5 text-center">
                    <p className="text-xl font-bold text-amber-300">
                      {totalDraftChapters}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#98a2b3]">ฉบับร่าง</p>
                  </div>
                )}
              </div>
            </div>

            {/* Secondary recent items */}
            {continueItems.length > 1 && (
              <div className="relative mt-6 grid grid-cols-1 gap-2.5 border-t border-[#23293a]/80 pt-4 sm:grid-cols-2">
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
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#23293a] bg-[#0b0d12]/60 px-3.5 py-2.5 transition hover:border-[#343d54] hover:bg-[#181c28]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {item.series.title}
                        </p>
                        <p className="truncate text-xs text-[#98a2b3]">
                          ตอนที่ {formatChapterNumber(item.chapter.chapterNumber)}{" "}
                          • หน้า {item.progress.pageNumber}/
                          {item.chapter.pageCount}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#181c28] px-2.5 py-1 text-xs font-medium text-[#d0d5dd]">
                        {pct}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="mb-8 rounded-3xl border border-[#23293a] bg-[#12151e] p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#f05252]/30 bg-[#f05252]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#ff8686]">
                  <Sparkles className="h-3 w-3" />
                  KuroShelf Library
                </div>
                <h1 className="text-xl font-bold text-white sm:text-2xl">
                  คลังมังงะแปล
                </h1>
                <p className="mt-1 text-sm text-[#98a2b3]">
                  เลือกเรื่องด้านล่างเพื่อเปิดอ่านได้เลย — จำหน้าที่อ่านค้างไว้ในเครื่องนี้ให้อัตโนมัติ
                </p>
              </div>
              <div className="flex gap-2.5">
                <div className="rounded-2xl border border-[#23293a] bg-[#0b0d12]/80 px-4 py-2.5 text-center">
                  <p className="text-lg font-bold text-white">{series.length}</p>
                  <p className="text-[10px] text-[#98a2b3]">เรื่อง</p>
                </div>
                <div className="rounded-2xl border border-[#23293a] bg-[#0b0d12]/80 px-4 py-2.5 text-center">
                  <p className="text-lg font-bold text-emerald-300">
                    {totalPublishedChapters}
                  </p>
                  <p className="text-[10px] text-[#98a2b3]">ตอนพร้อมอ่าน</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Action & Filter Toolbar */}
        <section className="mb-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อเรื่อง ชื่อญี่ปุ่น หรือแท็ก..."
                className="w-full rounded-xl border border-[#23293a] bg-[#12151e] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
              />
            </div>

            {isLiveMode && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/upload?tab=sync"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#23293a] bg-[#12151e] px-3.5 py-2.5 text-sm font-medium text-[#d0d5dd] transition hover:border-[#343d54] hover:text-white"
                >
                  <FolderSync className="h-4 w-4 text-emerald-400" />
                  <span>Sync Drive</span>
                </Link>
                <Link
                  href="/upload"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#23293a] bg-[#12151e] px-3.5 py-2.5 text-sm font-medium text-[#d0d5dd] transition hover:border-[#343d54] hover:text-white"
                >
                  <Upload className="h-4 w-4" />
                  <span>อัปโหลดตอน</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#f05252] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/20 transition hover:bg-[#e03e3e]"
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
                        ? "border-[#f05252] bg-[#f05252]/15 text-white"
                        : "border-[#23293a] bg-[#12151e] text-[#98a2b3] hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              <div className="mx-1 h-4 w-px shrink-0 bg-[#23293a]" />

              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                aria-label="กรองตามแท็ก"
                className="shrink-0 rounded-full border border-[#23293a] bg-[#12151e] px-3 py-1.5 text-xs font-medium text-[#d0d5dd] focus:border-[#f05252] focus:outline-none"
              >
                <option value="all">ทุกแท็ก</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 self-end lg:self-auto">
              <div className="relative flex items-center">
                <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#667085]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  aria-label="เรียงลำดับ"
                  className="rounded-lg border border-[#23293a] bg-[#12151e] py-1.5 pl-8 pr-3 text-xs font-medium text-[#d0d5dd] focus:border-[#f05252] focus:outline-none"
                >
                  <option value="lastRead">อ่านล่าสุด</option>
                  <option value="updated">อัปเดตล่าสุด</option>
                  <option value="title">ชื่อ ก–ฮ / A–Z</option>
                </select>
              </div>
              <div className="flex items-center rounded-lg border border-[#23293a] bg-[#12151e] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="มุมมองตาราง"
                  className={`rounded-md p-1.5 transition ${
                    viewMode === "grid"
                      ? "bg-[#23293a] text-white"
                      : "text-[#667085] hover:text-white"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="มุมมองรายการ"
                  className={`rounded-md p-1.5 transition ${
                    viewMode === "list"
                      ? "bg-[#23293a] text-white"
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
          <div className="rounded-2xl border border-dashed border-[#2a3246] bg-[#12151e]/50 px-6 py-16 text-center">
            <p className="text-base font-semibold text-white">
              ไม่พบเรื่องที่ตรงกับการค้นหา
            </p>
            <p className="mt-1 text-sm text-[#98a2b3]">
              ลองล้างตัวกรองหรือเพิ่มเรื่องใหม่เข้าคลังได้เลยครับ
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredSeries.map((item) => {
              const itemChapters = chapters.filter((c) => c.seriesId === item.id);
              const latest = [...itemChapters].sort(
                (a, b) => b.chapterNumber - a.chapterNumber
              )[0];
              const prog = progressMap.get(item.id);
              const statusStyle = STATUS_COLORS[item.status];
              const readCount = itemChapters.filter((c) => c.isRead).length;
              const draftCount = itemChapters.filter((c) => c.isDraft).length;

              return (
                <Link
                  key={item.id}
                  href={`/series/${item.id}`}
                  className="group flex flex-col rounded-2xl border border-transparent p-1.5 transition hover:border-[#23293a] hover:bg-[#12151e]"
                >
                  <div className="relative">
                    <MangaCover
                      series={item}
                      className="transition duration-300 group-hover:-translate-y-1 group-hover:shadow-2xl"
                    />
                    {isLiveMode && draftCount > 0 && (
                      <span className="absolute bottom-3 right-2.5 rounded-md border border-amber-400/35 bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur">
                        ร่าง {draftCount}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-1 flex-col px-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                        />
                        {STATUS_LABELS[item.status]}
                      </span>
                      <span className="text-[11px] text-[#98a2b3]">
                        {itemChapters.length} ตอน
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-1 text-xs text-[#98a2b3]">
                      {latest
                        ? `ล่าสุดตอนที่ ${formatChapterNumber(latest.chapterNumber)}`
                        : "ยังไม่มีตอน"}
                    </p>

                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#23293a]">
                      <div
                        className="h-full rounded-full bg-[#f05252]"
                        style={{
                          width: `${
                            itemChapters.length > 0
                              ? Math.round((readCount / itemChapters.length) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    {prog && (
                      <p className="mt-1 text-[10px] text-[#667085]">
                        อ่านล่าสุด <RelativeTime iso={prog.updatedAt} />
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </section>
        ) : (
          <section className="space-y-2.5">
            {filteredSeries.map((item) => {
              const itemChapters = chapters.filter((c) => c.seriesId === item.id);
              const latest = [...itemChapters].sort(
                (a, b) => b.chapterNumber - a.chapterNumber
              )[0];
              const statusStyle = STATUS_COLORS[item.status];
              return (
                <Link
                  key={item.id}
                  href={`/series/${item.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-[#23293a] bg-[#12151e] p-3 transition hover:border-[#343d54] hover:bg-[#181c28]"
                >
                  <div className="w-16 shrink-0">
                    <MangaCover series={item} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-bold text-white sm:text-base">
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
                    <p className="mt-0.5 truncate text-xs text-[#98a2b3]">
                      {item.altTitle}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#0b0d12] px-2 py-0.5 text-[10px] text-[#d0d5dd]">
                        {READ_MODE_LABELS[item.defaultReadMode]}
                      </span>
                      {item.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#0b0d12] px-2 py-0.5 text-[10px] text-[#98a2b3]"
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
                    <p className="mt-0.5 text-xs text-[#98a2b3]">
                      อัปเดต <RelativeTime iso={item.updatedAt} />
                    </p>
                  </div>
                </Link>
              );
            })}
          </section>
        )}

        <footer className="mt-14 flex flex-col items-center justify-between gap-2 border-t border-[#23293a]/70 pt-6 text-xs text-[#667085] sm:flex-row">
          <p>KuroShelf — เว็บอ่านมังงะแปลส่วนตัว (โหมดหน้าบ้านพร้อมข้อมูลจำลอง)</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-[#d0d5dd]">
              Privacy Policy
            </Link>
            <Link href="/settings" className="hover:text-[#d0d5dd]">
              การตั้งค่า Supabase & Drive
            </Link>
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
