"use client";

import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Languages,
  Maximize2,
  Minimize2,
  ScrollText,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MangaPageArt } from "@/components/MangaPageArt";
import { useMangaStore } from "@/lib/store";
import { formatChapterNumber } from "@/lib/format";
import type { ReadMode } from "@/types/manga";

function ReaderContent({
  seriesId,
  chapterId,
}: {
  seriesId: string;
  chapterId: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    hydrated,
    isLiveMode,
    isPublicCatalog,
    getSeriesById,
    getChaptersBySeries,
    getPagesByChapter,
    loadPagesForChapter,
    saveProgress,
    readerSettings,
    updateReaderSettings,
  } = useMangaStore();

  const series = getSeriesById(seriesId);
  const chapters = useMemo(
    () =>
      getChaptersBySeries(seriesId).sort(
        (a, b) => a.chapterNumber - b.chapterNumber
      ),
    [getChaptersBySeries, seriesId]
  );
  const chapterIndex = chapters.findIndex((c) => c.id === chapterId);
  const chapter = chapterIndex >= 0 ? chapters[chapterIndex] : undefined;
  const prevChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : undefined;
  const nextChapter =
    chapterIndex >= 0 && chapterIndex < chapters.length - 1
      ? chapters[chapterIndex + 1]
      : undefined;

  const pages = useMemo(
    () => (chapter ? getPagesByChapter(chapter) : []),
    [chapter, getPagesByChapter]
  );

  const hasRawPages = useMemo(
    () => pages.some((p) => Boolean(p.rawDriveFileId) || Boolean(p.rawLines)),
    [pages]
  );

  const [loadingPages, setLoadingPages] = useState(false);

  useEffect(() => {
    if ((!isLiveMode && !isPublicCatalog) || !chapter || pages.length > 0) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoadingPages(true);
      void loadPagesForChapter(chapter).finally(() => {
        if (active) setLoadingPages(false);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isLiveMode, isPublicCatalog, chapter, pages.length, loadPagesForChapter]);

  const initialPage = Math.min(
    Math.max(1, Number(searchParams.get("page")) || 1),
    Math.max(1, pages.length || 1)
  );

  const [readMode, setReadMode] = useState<ReadMode>(
    series?.defaultReadMode ?? "vertical"
  );
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const [scrollPct, setScrollPct] = useState(0);
  const [showHud, setShowHud] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [widthPx, setWidthPx] = useState(readerSettings.defaultWidth);
  const [gapPx, setGapPx] = useState(readerSettings.verticalGap);
  const lastScrollY = useRef(0);

  // Sync default read mode when series loads asynchronously
  useEffect(() => {
    if (!series) return;
    const timer = window.setTimeout(() => {
      setReadMode(series.defaultReadMode);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [series]);

  // Save reading progress whenever chapter or page changes
  useEffect(() => {
    if (!series || !chapter) return;
    const ratio = pages.length > 0 ? currentPage / pages.length : 0;
    saveProgress(series.id, chapter.id, currentPage, ratio);
  }, [series, chapter, currentPage, pages.length, saveProgress]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    } else {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const goNextPage = useCallback(() => {
    if (readMode === "vertical") {
      window.scrollBy({ top: window.innerHeight * 0.85, behavior: "smooth" });
      return;
    }
    if (currentPage < pages.length) {
      setCurrentPage((p) => p + 1);
      window.scrollTo({ top: 0 });
    } else if (nextChapter) {
      router.push(`/read/${seriesId}/${nextChapter.id}`);
    }
  }, [readMode, currentPage, pages.length, nextChapter, router, seriesId]);

  const goPrevPage = useCallback(() => {
    if (readMode === "vertical") {
      window.scrollBy({ top: -window.innerHeight * 0.85, behavior: "smooth" });
      return;
    }
    if (currentPage > 1) {
      setCurrentPage((p) => p - 1);
      window.scrollTo({ top: 0 });
    } else if (prevChapter) {
      router.push(`/read/${seriesId}/${prevChapter.id}`);
    }
  }, [readMode, currentPage, prevChapter, router, seriesId]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        if (readMode === "paged_rtl") goPrevPage();
        else goNextPage();
      } else if (e.key === "ArrowLeft") {
        if (readMode === "paged_rtl") goNextPage();
        else goPrevPage();
      } else if (e.key === " ") {
        e.preventDefault();
        goNextPage();
      } else if (e.key.toLowerCase() === "r" && hasRawPages) {
        setShowRaw((v) => !v);
      } else if (e.key.toLowerCase() === "h") {
        setShowHud((v) => !v);
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readMode, hasRawPages, goNextPage, goPrevPage, toggleFullscreen]);

  // Track visible page + smart auto-hide HUD on scroll down in vertical mode
  useEffect(() => {
    if (readMode !== "vertical" || pages.length === 0) return;
    const onScroll = () => {
      const y = window.scrollY;
      const docHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, y / docHeight));
      setScrollPct(Math.round(ratio * 100));
      setCurrentPage(
        Math.min(pages.length, Math.max(1, Math.ceil(ratio * pages.length)))
      );

      // Auto-hide HUD while scrolling down past top; show when scrolling up or near bottom
      const delta = y - lastScrollY.current;
      if (y < 80 || ratio > 0.96) {
        setShowHud(true);
      } else if (delta > 18) {
        setShowHud(false);
        setShowSettings(false);
      } else if (delta < -14) {
        setShowHud(true);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [readMode, pages.length]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#06070a] text-sm text-[#98a2b3]">
        กำลังเตรียมหน้าอ่าน...
      </div>
    );
  }

  if (!series || !chapter) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#06070a] px-4 text-center">
        <h1 className="text-lg font-bold text-white">ไม่พบตอนนี้</h1>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับคลังเรื่อง
        </Link>
      </div>
    );
  }

  const activePage = pages[currentPage - 1] ?? pages[0];
  const progressBarPct =
    readMode === "vertical"
      ? scrollPct
      : pages.length > 0
      ? Math.round((currentPage / pages.length) * 100)
      : 0;

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readMode === "vertical") {
      setShowHud((v) => !v);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.3) {
      if (readMode === "paged_rtl") goNextPage();
      else goPrevPage();
    } else if (relX > 0.7) {
      if (readMode === "paged_rtl") goPrevPage();
      else goNextPage();
    } else {
      setShowHud((v) => !v);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#06070a] text-white">
      {/* Permanent thin top progress hairline */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-white/[0.06]">
        <div
          className="h-full bg-gradient-to-r from-[#f05252] to-[#ff7b7b] transition-all duration-150"
          style={{ width: `${progressBarPct}%` }}
        />
      </div>

      {/* Top Floating HUD */}
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#0a0c12]/88 backdrop-blur-xl transition-transform duration-200 ${
          showHud ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={`/series/${series.id}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#d0d5dd] transition hover:bg-white/10 hover:text-white"
              aria-label="กลับหน้ารายการตอน"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white sm:text-sm">
                {series.title}
              </p>
              <p className="truncate text-[11px] text-[#98a2b3]">
                ตอนที่ {formatChapterNumber(chapter.chapterNumber)}
                {chapter.title &&
                chapter.title !== `ตอนที่ ${formatChapterNumber(chapter.chapterNumber)}`
                  ? ` — ${chapter.title}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasRawPages && (
              <button
                type="button"
                onClick={() => setShowRaw((v) => !v)}
                title="สลับเทียบต้นฉบับ RAW (กด R)"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showRaw
                    ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                    : "border-white/10 bg-white/5 text-[#d0d5dd] hover:bg-white/10"
                }`}
              >
                <Languages className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {showRaw ? "ต้นฉบับ RAW" : "แปลไทย TH"}
                </span>
                <span className="sm:hidden">{showRaw ? "RAW" : "TH"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              title="เต็มหน้าจอ (กด F)"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#d0d5dd] transition hover:bg-white/10 sm:flex"
              aria-label="เต็มหน้าจอ"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                showSettings
                  ? "border-[#f05252] bg-[#f05252]/20 text-white"
                  : "border-white/10 bg-white/5 text-[#d0d5dd] hover:bg-white/10"
              }`}
              aria-label="ตั้งค่าหน้าอ่าน"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Settings Drawer */}
      {showSettings && (
        <div className="fixed right-3 top-16 z-50 w-72 rounded-2xl border border-white/15 bg-[#10131c]/95 p-4 shadow-2xl backdrop-blur-xl sm:right-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">ตั้งค่าหน้าอ่าน</h2>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="rounded-lg p-1 text-[#98a2b3] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs text-[#98a2b3]">โหมดการอ่าน</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "vertical", label: "แนวตั้ง", icon: ScrollText },
                    { key: "paged_rtl", label: "RTL", icon: Columns2 },
                    { key: "paged_ltr", label: "LTR", icon: Columns2 },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setReadMode(m.key)}
                      className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition ${
                        readMode === m.key
                          ? "border-[#f05252] bg-[#f05252]/18 text-white"
                          : "border-white/10 bg-[#08090e] text-[#98a2b3] hover:text-white"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#98a2b3]">ความกว้างหน้า</span>
                <span className="font-mono text-white">{widthPx}px</span>
              </div>
              <input
                type="range"
                min={420}
                max={1200}
                step={20}
                value={widthPx}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setWidthPx(val);
                  updateReaderSettings({ defaultWidth: val });
                }}
                className="w-full accent-[#f05252]"
              />
            </div>

            {readMode === "vertical" && (
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#98a2b3]">ระยะห่างระหว่างหน้า</span>
                  <span className="font-mono text-white">{gapPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={32}
                  step={4}
                  value={gapPx}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setGapPx(val);
                    updateReaderSettings({ verticalGap: val });
                  }}
                  className="w-full accent-[#f05252]"
                />
              </div>
            )}

            <p className="rounded-xl bg-[#08090e] px-3 py-2 text-[11px] leading-relaxed text-[#98a2b3]">
              คีย์ลัด: <span className="font-mono text-white">← / →</span>{" "}
              เปลี่ยนหน้า • <span className="font-mono text-white">Space</span>{" "}
              เลื่อน • <span className="font-mono text-white">F</span> เต็มจอ •{" "}
              <span className="font-mono text-white">H</span> ซ่อนเมนู
            </p>
          </div>
        </div>
      )}

      {/* Main Reader Canvas */}
      <main
        onClick={handleStageClick}
        className={`mx-auto flex min-h-screen cursor-pointer flex-col items-center px-0 pb-28 pt-14 sm:px-4 ${
          readMode === "vertical" ? "" : "justify-center"
        }`}
      >
        {loadingPages ? (
          <div
            className="w-full space-y-3 py-6"
            style={{ maxWidth: `${widthPx}px` }}
          >
            <div className="skeleton aspect-[2/3] w-full rounded-xl" />
            <div className="skeleton aspect-[2/3] w-full rounded-xl" />
          </div>
        ) : pages.length === 0 ? (
          <div className="py-28 text-center text-sm text-[#98a2b3]">
            ยังไม่มีไฟล์รูปในตอนนี้
          </div>
        ) : readMode === "vertical" ? (
          <div
            className="flex w-full flex-col items-center"
            style={{ maxWidth: `${widthPx}px`, gap: `${gapPx}px` }}
          >
            {pages.map((page) => (
              <MangaPageArt
                key={page.id}
                page={page}
                seriesTitle={series.title}
                chapterNumber={chapter.chapterNumber}
                showRaw={showRaw}
              />
            ))}

            {/* End-of-chapter Navigation Card */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-3 mt-10 w-[calc(100%-1.5rem)] rounded-3xl border border-white/10 bg-[#10131c] p-6 text-center shadow-2xl sm:mx-0 sm:w-full"
            >
              <p className="text-xs font-medium uppercase tracking-widest text-[#98a2b3]">
                จบตอนที่ {formatChapterNumber(chapter.chapterNumber)}
              </p>
              <p className="mt-1.5 text-lg font-bold text-white">
                {series.title}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#cbd5e1] hover:bg-white/10"
                >
                  <ArrowUp className="h-4 w-4" />
                  ขึ้นบนสุด
                </button>
                {prevChapter && (
                  <Link
                    href={`/read/${series.id}/${prevChapter.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.12]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    ตอนที่ {formatChapterNumber(prevChapter.chapterNumber)}
                  </Link>
                )}
                {nextChapter ? (
                  <Link
                    href={`/read/${series.id}/${nextChapter.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f05252] px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/30 hover:bg-[#e03e3e]"
                  >
                    อ่านตอนถัดไป (
                    {formatChapterNumber(nextChapter.chapterNumber)})
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <Link
                    href={`/series/${series.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f05252] px-6 py-2.5 text-sm font-semibold text-white"
                  >
                    กลับหน้ารายการตอน
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full" style={{ maxWidth: `${widthPx}px` }}>
            {activePage && (
              <MangaPageArt
                page={activePage}
                seriesTitle={series.title}
                chapterNumber={chapter.chapterNumber}
                showRaw={showRaw}
              />
            )}
            <p className="mt-3 text-center text-[11px] text-[#667085]">
              {readMode === "paged_rtl"
                ? "โหมดญี่ปุ่น (ขวา→ซ้าย): แตะฝั่งซ้ายไปหน้าถัดไป • แตะตรงกลางซ่อนเมนู"
                : "โหมดซ้าย→ขวา: แตะฝั่งขวาไปหน้าถัดไป • แตะตรงกลางซ่อนเมนู"}
            </p>
          </div>
        )}
      </main>

      {/* Subtle floating page badge when HUD is hidden */}
      {!showHud && pages.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-30 rounded-full border border-white/15 bg-black/70 px-3 py-1 font-mono text-[11px] text-white/80 backdrop-blur-md">
          {currentPage} / {pages.length}
        </div>
      )}

      {/* Bottom Floating HUD */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0a0c12]/88 backdrop-blur-xl transition-transform duration-200 ${
          showHud ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-3 sm:px-5">
          <button
            type="button"
            disabled={!prevChapter}
            onClick={() =>
              prevChapter && router.push(`/read/${series.id}/${prevChapter.id}`)
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:bg-white/10 disabled:opacity-30"
            aria-label="ตอนก่อนหน้า"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <select
            value={chapter.id}
            onChange={(e) => router.push(`/read/${series.id}/${e.target.value}`)}
            aria-label="เลือกตอน"
            className="hidden max-w-[170px] shrink-0 rounded-xl border border-white/10 bg-[#171b27] px-2.5 py-2 text-xs text-white focus:border-[#f05252] focus:outline-none sm:block"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                ตอนที่ {formatChapterNumber(c.chapterNumber)}
              </option>
            ))}
          </select>

          <div className="flex flex-1 items-center gap-2.5">
            <span className="w-7 text-right font-mono text-xs text-white">
              {currentPage}
            </span>
            <input
              type="range"
              min={1}
              max={Math.max(1, pages.length)}
              value={currentPage}
              onChange={(e) => {
                const targetPage = Number(e.target.value);
                setCurrentPage(targetPage);
                if (readMode === "vertical") {
                  const ratio =
                    pages.length > 1
                      ? (targetPage - 1) / (pages.length - 1)
                      : 0;
                  const top =
                    ratio *
                    Math.max(
                      0,
                      document.documentElement.scrollHeight - window.innerHeight
                    );
                  window.scrollTo({ top, behavior: "smooth" });
                }
              }}
              className="flex-1 accent-[#f05252]"
            />
            <span className="w-7 font-mono text-xs text-[#98a2b3]">
              {pages.length}
            </span>
          </div>

          <button
            type="button"
            disabled={!nextChapter}
            onClick={() =>
              nextChapter && router.push(`/read/${series.id}/${nextChapter.id}`)
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:bg-white/10 disabled:opacity-30"
            aria-label="ตอนถัดไป"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}

function ReaderParamsWrapper({
  params,
}: {
  params: Promise<{ seriesId: string; chapterId: string }>;
}) {
  const { seriesId, chapterId } = use(params);
  return <ReaderContent seriesId={seriesId} chapterId={chapterId} />;
}

export default function ReaderPage({
  params,
}: {
  params: Promise<{ seriesId: string; chapterId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#06070a] text-sm text-[#98a2b3]">
          กำลังเปิดหน้าอ่าน...
        </div>
      }
    >
      <ReaderParamsWrapper params={params} />
    </Suspense>
  );
}
