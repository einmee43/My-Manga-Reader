"use client";

import { Suspense, use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Circle,
  Cloud,
  Edit3,
  EyeOff,
  FolderSync,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { MangaCover } from "@/components/MangaCover";
import { RelativeTime } from "@/components/RelativeTime";
import { useMangaStore } from "@/lib/store";
import {
  formatChapterNumber,
  READ_MODE_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
} from "@/lib/format";
import type { GlossaryTerm, ReadMode, SeriesStatus } from "@/types/manga";

type TabKey = "chapters" | "glossary" | "edit";
const CHUNK_SIZE = 100;

function SeriesDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const {
    hydrated,
    isLiveMode,
    refreshLiveData,
    getSeriesById,
    getChaptersBySeries,
    getProgressBySeries,
    getGlossaryBySeries,
    updateSeries,
    deleteSeries,
    addChapter,
    toggleChapterRead,
    toggleChapterDraft,
    deleteChapter,
    addGlossaryTerm,
    deleteGlossaryTerm,
  } = useMangaStore();

  const series = getSeriesById(id);
  const chapters = getChaptersBySeries(id);
  const progress = getProgressBySeries(id);
  const glossary = getGlossaryBySeries(id);

  const [tab, setTab] = useState<TabKey>("chapters");
  const [sortDesc, setSortDesc] = useState(true);
  const [chapterView, setChapterView] = useState<"grid" | "list">("list");
  const [chapterSearch, setChapterSearch] = useState("");
  const [selectedRangeIdx, setSelectedRangeIdx] = useState(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Glossary form
  const [glOriginal, setGlOriginal] = useState("");
  const [glThai, setGlThai] = useState("");
  const [glCategory, setGlCategory] =
    useState<GlossaryTerm["category"]>("term");
  const [glNote, setGlNote] = useState("");
  const [glSearch, setGlSearch] = useState("");

  // Edit form
  const [editTitle, setEditTitle] = useState(series?.title ?? "");
  const [editAlt, setEditAlt] = useState(series?.altTitle ?? "");
  const [editDesc, setEditDesc] = useState(series?.description ?? "");
  const [editStatus, setEditStatus] = useState<SeriesStatus>(
    series?.status ?? "ongoing"
  );
  const [editMode, setEditMode] = useState<ReadMode>(
    series?.defaultReadMode ?? "paged_rtl"
  );
  const [editDriveId, setEditDriveId] = useState(series?.driveFolderId ?? "");
  const [savedNotice, setSavedNotice] = useState(false);

  const sortedChapters = useMemo(() => {
    return [...chapters].sort((a, b) =>
      sortDesc
        ? b.chapterNumber - a.chapterNumber
        : a.chapterNumber - b.chapterNumber
    );
  }, [chapters, sortDesc]);

  // Build range chunks when there are many chapters (e.g., 382 chapters -> 1-100, 101-200, ...)
  const ranges = useMemo(() => {
    if (sortedChapters.length <= CHUNK_SIZE) return [];
    const chunks: Array<{
      label: string;
      items: typeof sortedChapters;
    }> = [];
    for (let i = 0; i < sortedChapters.length; i += CHUNK_SIZE) {
      const slice = sortedChapters.slice(i, i + CHUNK_SIZE);
      const first = formatChapterNumber(slice[0].chapterNumber);
      const last = formatChapterNumber(slice[slice.length - 1].chapterNumber);
      chunks.push({
        label: sortDesc ? `${last}–${first}` : `${first}–${last}`,
        items: slice,
      });
    }
    return chunks;
  }, [sortedChapters, sortDesc]);

  const visibleChapters = useMemo(() => {
    const q = chapterSearch.trim().toLowerCase();
    if (q) {
      return sortedChapters.filter(
        (c) =>
          String(c.chapterNumber).includes(q) ||
          c.title.toLowerCase().includes(q)
      );
    }
    if (ranges.length > 0) {
      const safeIdx = Math.min(selectedRangeIdx, ranges.length - 1);
      return ranges[safeIdx].items;
    }
    return sortedChapters;
  }, [sortedChapters, chapterSearch, ranges, selectedRangeIdx]);

  const filteredGlossary = useMemo(() => {
    const q = glSearch.trim().toLowerCase();
    if (!q) return glossary;
    return glossary.filter((t) =>
      `${t.original} ${t.thai} ${t.note}`.toLowerCase().includes(q)
    );
  }, [glossary, glSearch]);

  if (!hydrated) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <div className="skeleton h-64 w-full rounded-3xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
          <div className="skeleton h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!series) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-4xl px-4 py-20 text-center">
          <h1 className="text-xl font-bold text-white">ไม่พบเรื่องนี้ในคลัง</h1>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับคลังเรื่อง
          </Link>
        </main>
      </div>
    );
  }

  const statusStyle = STATUS_COLORS[series.status];
  const ascChapters = [...chapters].sort(
    (a, b) => a.chapterNumber - b.chapterNumber
  );
  const firstChapter = ascChapters[0];
  const latestChapter = ascChapters[ascChapters.length - 1];
  const continueChapter = chapters.find((c) => c.id === progress?.chapterId);
  const readCount = chapters.filter((c) => c.isRead).length;

  const handleJumpChapter = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(chapterSearch.trim());
    if (Number.isNaN(num)) return;
    const match = chapters.find((c) => c.chapterNumber === num);
    if (match) {
      router.push(`/read/${series.id}/${match.id}`);
    }
  };

  const handleDemoSync = async () => {
    if (isLiveMode) {
      setSyncMessage("กำลังสแกนโฟลเดอร์ Google Drive...");
      const res = await fetch("/api/drive/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seriesId: series.title,
          driveFolderId: series.driveFolderId.startsWith("pending_")
            ? undefined
            : series.driveFolderId,
        }),
      });
      const data = (await res.json()) as {
        syncedChapters?: number;
        syncedPages?: number;
        error?: string;
      };
      if (!res.ok) {
        setSyncMessage(`Sync ไม่สำเร็จ: ${data.error || res.statusText}`);
      } else {
        await refreshLiveData();
        setSyncMessage(
          `Sync สำเร็จ! เพิ่ม ${data.syncedChapters ?? 0} ตอนใหม่ • อัปเดต ${data.syncedPages ?? 0} หน้า`
        );
      }
      setTimeout(() => setSyncMessage(null), 5000);
      return;
    }

    const maxNum = chapters.reduce(
      (max, c) => Math.max(max, Math.floor(c.chapterNumber)),
      0
    );
    const nextNum = maxNum + 1;
    await addChapter({
      seriesId: series.id,
      chapterNumber: nextNum,
      title: `ตอนใหม่ที่ Sync จาก Drive`,
      isDraft: false,
      pages: [],
    });
    setSyncMessage(
      `จำลอง Sync สำเร็จ: พบโฟลเดอร์ ch_${String(nextNum).padStart(4, "0")}`
    );
    setTimeout(() => setSyncMessage(null), 4000);
  };

  const handleAddGlossary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!glOriginal.trim() || !glThai.trim()) return;
    addGlossaryTerm({
      seriesId: series.id,
      original: glOriginal.trim(),
      thai: glThai.trim(),
      category: glCategory,
      note: glNote.trim(),
    });
    setGlOriginal("");
    setGlThai("");
    setGlNote("");
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSeries(series.id, {
      title: editTitle.trim() || series.title,
      altTitle: editAlt.trim(),
      description: editDesc.trim(),
      status: editStatus,
      defaultReadMode: editMode,
      driveFolderId: editDriveId.trim() || series.driveFolderId,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="min-h-screen pb-24 md:pb-12">
      <Navbar />

      {/* Atmospheric Series Hero */}
      <div className="relative overflow-hidden border-b border-white/[0.08] bg-[#10131c]">
        {series.coverImageUrl ? (
          <div
            className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-20 blur-3xl"
            style={{ backgroundImage: `url(${series.coverImageUrl})` }}
          />
        ) : (
          <div
            className="pointer-events-none absolute -top-32 left-1/3 h-80 w-80 rounded-full opacity-25 blur-3xl"
            style={{ backgroundColor: series.coverStyle.accent }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08090e]/70 via-[#0d1018]/80 to-[#08090e]" />

        <div className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
          <Link
            href="/"
            className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#cbd5e1] transition hover:bg-white/[0.09] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับไปคลังเรื่อง
          </Link>

          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="w-40 shrink-0 sm:w-48">
              <MangaCover
                series={series}
                hideOverlayTitle
                className="shadow-2xl shadow-black/70"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                  />
                  {STATUS_LABELS[series.status]}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-xs text-[#e2e8f0]">
                  {READ_MODE_LABELS[series.defaultReadMode]}
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-xs text-[#cbd5e1]">
                  {chapters.length} ตอน
                </span>
                {isLiveMode && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 font-mono text-[11px] text-[#98a2b3]">
                    <Cloud className="h-3 w-3 text-emerald-400" />
                    {series.driveFolderId}
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {series.title}
              </h1>
              {series.altTitle && (
                <p className="mt-1 text-sm text-[#a6b0c3]">{series.altTitle}</p>
              )}

              {series.description && (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#d0d5dd]">
                  {series.description}
                </p>
              )}

              {series.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {series.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs text-[#cbd5e1]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {isLiveMode && chapters.length > 0 && (
                <div className="mt-5 max-w-sm">
                  <div className="mb-1 flex justify-between text-xs text-[#98a2b3]">
                    <span>ความคืบหน้าการอ่าน</span>
                    <span className="font-mono text-white">
                      {readCount} / {chapters.length} ตอน
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#f05252] to-[#ff7b7b]"
                      style={{
                        width: `${Math.round(
                          (readCount / Math.max(1, chapters.length)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {continueChapter ? (
                  <Link
                    href={`/read/${series.id}/${continueChapter.id}?page=${
                      progress?.pageNumber ?? 1
                    }`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/30 transition hover:bg-[#e03e3e]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    อ่านต่อตอนที่{" "}
                    {formatChapterNumber(continueChapter.chapterNumber)}
                  </Link>
                ) : firstChapter ? (
                  <Link
                    href={`/read/${series.id}/${firstChapter.id}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/30 transition hover:bg-[#e03e3e]"
                  >
                    <BookOpen className="h-4 w-4" />
                    เริ่มอ่านตอนที่{" "}
                    {formatChapterNumber(firstChapter.chapterNumber)}
                  </Link>
                ) : null}

                {latestChapter && latestChapter.id !== firstChapter?.id && (
                  <Link
                    href={`/read/${series.id}/${latestChapter.id}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.14]"
                  >
                    ตอนล่าสุด ({formatChapterNumber(latestChapter.chapterNumber)})
                  </Link>
                )}

                {isLiveMode && (
                  <>
                    <Link
                      href={`/upload?series=${series.id}`}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#e2e8f0] transition hover:border-white/20"
                    >
                      <Upload className="h-4 w-4" />
                      อัปโหลดตอน
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDemoSync()}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <FolderSync className="h-4 w-4" />
                      Sync จาก Drive
                    </button>
                  </>
                )}
              </div>

              {syncMessage && (
                <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                  {syncMessage}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs & Chapter Navigator */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2 border-b border-white/[0.08]">
          {(isLiveMode
            ? ([
                { key: "chapters", label: `ตอนทั้งหมด (${chapters.length})` },
                { key: "glossary", label: `คลังคำศัพท์ (${glossary.length})` },
                { key: "edit", label: "ตั้งค่าเรื่อง" },
              ] as const)
            : ([
                { key: "chapters", label: `ตอนทั้งหมด (${chapters.length})` },
              ] as const)
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                if (t.key === "edit") {
                  setEditTitle(series.title);
                  setEditAlt(series.altTitle);
                  setEditDesc(series.description);
                  setEditStatus(series.status);
                  setEditMode(series.defaultReadMode);
                  setEditDriveId(series.driveFolderId);
                }
              }}
              className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
                tab === t.key
                  ? "border-[#f05252] text-white"
                  : "border-transparent text-[#98a2b3] hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Chapters Tab — Built to handle 382+ chapters effortlessly! */}
        {tab === "chapters" && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <form
                onSubmit={handleJumpChapter}
                className="relative flex-1 sm:max-w-xs"
              >
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  value={chapterSearch}
                  onChange={(e) => setChapterSearch(e.target.value)}
                  placeholder="ค้นหา / ข้ามไปตอนที่... (Enter)"
                  className="w-full rounded-xl border border-white/10 bg-[#10131c] py-2 pl-10 pr-4 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252]/70 focus:outline-none"
                />
              </form>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSortDesc((v) => !v);
                    setSelectedRangeIdx(0);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#10131c] px-3 py-2 text-xs font-medium text-[#cbd5e1] transition hover:bg-white/[0.06]"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {sortDesc ? "ใหม่สุดก่อน" : "ตอน 1 ก่อน"}
                </button>
                <div className="flex items-center rounded-xl border border-white/10 bg-[#10131c] p-0.5">
                  <button
                    type="button"
                    onClick={() => setChapterView("grid")}
                    aria-label="มุมมองกริดตอน"
                    className={`rounded-lg p-1.5 transition ${
                      chapterView === "grid"
                        ? "bg-white/15 text-white"
                        : "text-[#667085] hover:text-white"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setChapterView("list")}
                    aria-label="มุมมองรายการตอน"
                    className={`rounded-lg p-1.5 transition ${
                      chapterView === "list"
                        ? "bg-white/15 text-white"
                        : "text-[#667085] hover:text-white"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Range Chunk Tabs (shows automatically when > 100 chapters!) */}
            {!chapterSearch.trim() && ranges.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {ranges.map((r, idx) => (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => setSelectedRangeIdx(idx)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition ${
                      idx === selectedRangeIdx
                        ? "border-[#f05252]/60 bg-[#f05252]/18 text-white"
                        : "border-white/[0.08] bg-white/[0.03] text-[#98a2b3] hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    ตอน {r.label}
                  </button>
                ))}
              </div>
            )}

            {visibleChapters.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#10131c]/50 py-14 text-center">
                <p className="text-sm font-medium text-white">ไม่พบตอนที่ค้นหา</p>
              </div>
            ) : chapterView === "grid" ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8 lg:grid-cols-10">
                {visibleChapters.map((ch) => {
                  const isCurrent = progress?.chapterId === ch.id;
                  return (
                    <Link
                      key={ch.id}
                      href={`/read/${series.id}/${ch.id}`}
                      className={`group flex flex-col items-center justify-center rounded-xl border py-3 text-center transition ${
                        isCurrent
                          ? "border-[#f05252] bg-[#f05252]/20 text-white"
                          : ch.isRead
                          ? "border-white/[0.05] bg-white/[0.02] text-[#667085] hover:border-white/15 hover:text-white"
                          : "border-white/10 bg-[#10131c] text-white hover:border-[#f05252]/50 hover:bg-[#171b27]"
                      }`}
                    >
                      <span className="font-mono text-sm font-bold">
                        {formatChapterNumber(ch.chapterNumber)}
                      </span>
                      <span className="mt-0.5 text-[10px] text-[#8a94a6]">
                        {ch.pageCount} หน้า
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10131c]/90">
                {visibleChapters.map((ch) => {
                  const isCurrent = progress?.chapterId === ch.id;
                  return (
                    <div
                      key={ch.id}
                      className={`flex flex-col gap-3 px-4 py-3.5 transition hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between ${
                        isCurrent ? "bg-[#f05252]/[0.07]" : ""
                      }`}
                    >
                      <Link
                        href={`/read/${series.id}/${ch.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3.5"
                      >
                        <span
                          className={`flex h-9 w-14 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ${
                            isCurrent
                              ? "bg-[#f05252] text-white"
                              : ch.isRead
                              ? "bg-white/[0.05] text-[#667085]"
                              : "bg-[#f05252]/15 text-[#ff8f8f]"
                          }`}
                        >
                          #{formatChapterNumber(ch.chapterNumber)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`truncate text-sm font-semibold ${
                                ch.isRead ? "text-[#98a2b3]" : "text-white"
                              }`}
                            >
                              {ch.title
                                ? ch.title
                                : `ตอนที่ ${formatChapterNumber(ch.chapterNumber)}`}
                            </p>
                            {ch.isDraft && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                <EyeOff className="h-2.5 w-2.5" />
                                ร่าง
                              </span>
                            )}
                            {isCurrent && (
                              <span className="rounded-md bg-[#f05252] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                อ่านถึงนี่
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#667085]">
                            {ch.pageCount} หน้า •{" "}
                            <RelativeTime iso={ch.updatedAt} />
                          </p>
                        </div>
                      </Link>

                      {isLiveMode && (
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => toggleChapterRead(ch.id)}
                            title={
                              ch.isRead ? "ทำเป็นยังไม่อ่าน" : "ทำเป็นอ่านแล้ว"
                            }
                            className="rounded-lg border border-white/10 bg-black/30 p-2 text-[#98a2b3] transition hover:text-emerald-300"
                          >
                            {ch.isRead ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleChapterDraft(ch.id)}
                            title="สลับสถานะ ร่าง / เผยแพร่"
                            className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] font-medium text-[#cbd5e1] transition hover:border-white/25"
                          >
                            {ch.isDraft ? "เผยแพร่" : "ซ่อนร่าง"}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteChapter(ch.id)}
                            title="ลบตอน"
                            className="rounded-lg border border-white/10 bg-black/30 p-2 text-[#667085] transition hover:border-red-500/40 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Glossary Tab */}
        {tab === "glossary" && isLiveMode && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleAddGlossary}
              className="h-fit space-y-3 rounded-2xl border border-white/[0.08] bg-[#10131c] p-5"
            >
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-[#f05252]" />
                เพิ่มคำศัพท์ / ชื่อตัวละคร
              </h2>
              <input
                required
                value={glOriginal}
                onChange={(e) => setGlOriginal(e.target.value)}
                placeholder="คำต้นฉบับ เช่น 黒月印"
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3 py-2 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
              />
              <input
                required
                value={glThai}
                onChange={(e) => setGlThai(e.target.value)}
                placeholder="คำแปลไทย เช่น ตราจันทร์ทมิฬ"
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3 py-2 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
              />
              <select
                value={glCategory}
                onChange={(e) =>
                  setGlCategory(e.target.value as GlossaryTerm["category"])
                }
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3 py-2 text-sm text-white focus:border-[#f05252] focus:outline-none"
              >
                <option value="term">คำศัพท์เฉพาะ</option>
                <option value="character">ชื่อตัวละคร</option>
                <option value="pronoun">สรรพนาม / โทนพูด</option>
                <option value="place">สถานที่</option>
              </select>
              <textarea
                rows={2}
                value={glNote}
                onChange={(e) => setGlNote(e.target.value)}
                placeholder="หมายเหตุกันแปลเพี้ยนระหว่างตอน..."
                className="w-full resize-none rounded-xl border border-white/10 bg-[#08090e] px-3 py-2 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#f05252] py-2.5 text-sm font-semibold text-white transition hover:bg-[#e03e3e]"
              >
                บันทึกคำศัพท์
              </button>
            </form>

            <div className="space-y-3 lg:col-span-2">
              <input
                value={glSearch}
                onChange={(e) => setGlSearch(e.target.value)}
                placeholder="ค้นหาในคลังคำศัพท์เรื่องนี้..."
                className="w-full rounded-xl border border-white/10 bg-[#10131c] px-4 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
              />
              {filteredGlossary.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 py-12 text-center text-sm text-[#98a2b3]">
                  ยังไม่มีคำศัพท์ที่บันทึกไว้สำหรับเรื่องนี้
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10131c]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.08] bg-black/30 text-xs text-[#98a2b3]">
                      <tr>
                        <th className="px-4 py-3 font-medium">ต้นฉบับ</th>
                        <th className="px-4 py-3 font-medium">คำแปลไทย</th>
                        <th className="hidden px-4 py-3 font-medium sm:table-cell">
                          โน้ต
                        </th>
                        <th className="px-3 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredGlossary.map((item) => (
                        <tr key={item.id} className="hover:bg-white/[0.03]">
                          <td className="px-4 py-3 font-medium text-white">
                            {item.original}
                          </td>
                          <td className="px-4 py-3 text-emerald-300">
                            {item.thai}
                          </td>
                          <td className="hidden px-4 py-3 text-xs text-[#98a2b3] sm:table-cell">
                            {item.note || "-"}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => deleteGlossaryTerm(item.id)}
                              className="rounded p-1.5 text-[#667085] hover:text-red-400"
                              aria-label="ลบคำศัพท์"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Edit Tab */}
        {tab === "edit" && isLiveMode && (
          <form
            onSubmit={handleSaveEdit}
            className="max-w-2xl space-y-4 rounded-2xl border border-white/[0.08] bg-[#10131c] p-6"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Edit3 className="h-4 w-4 text-[#f05252]" />
              แก้ไขรายละเอียดเรื่อง
            </h2>
            <div>
              <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                ชื่อเรื่อง (ไทย)
              </label>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                ชื่อต้นฉบับ
              </label>
              <input
                value={editAlt}
                onChange={(e) => setEditAlt(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                  สถานะ
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as SeriesStatus)}
                  className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
                >
                  <option value="ongoing">กำลังแปล</option>
                  <option value="completed">จบแล้ว</option>
                  <option value="hiatus">ดองไว้</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                  โหมดอ่านเริ่มต้น
                </label>
                <select
                  value={editMode}
                  onChange={(e) => setEditMode(e.target.value as ReadMode)}
                  className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
                >
                  <option value="paged_rtl">เปิดหน้า ขวา → ซ้าย</option>
                  <option value="vertical">เลื่อนแนวตั้ง</option>
                  <option value="paged_ltr">เปิดหน้า ซ้าย → ขวา</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                Google Drive Folder ID
              </label>
              <input
                value={editDriveId}
                onChange={(e) => setEditDriveId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#f05252] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#cbd5e1]">
                เรื่องย่อ
              </label>
              <textarea
                rows={4}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full resize-none rounded-xl border border-white/10 bg-[#08090e] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  deleteSeries(series.id);
                  router.push("/");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                ลบเรื่องนี้ออกจากคลัง
              </button>
              <div className="flex items-center gap-3">
                {savedNotice && (
                  <span className="text-xs text-emerald-300">บันทึกแล้ว!</span>
                )}
                <button
                  type="submit"
                  className="rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e03e3e]"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default function SeriesDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen p-12 text-center text-sm text-[#98a2b3]">
          กำลังโหลดรายละเอียดเรื่อง...
        </div>
      }
    >
      <SeriesDetailContent params={params} />
    </Suspense>
  );
}
