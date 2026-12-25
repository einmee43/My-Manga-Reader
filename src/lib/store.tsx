"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  Chapter,
  CoverStyle,
  GlossaryTerm,
  MangaPage,
  ReadMode,
  ReaderSettings,
  ReadingProgress,
  Series,
  SeriesStatus,
} from "@/types/manga";
import {
  buildDemoPages,
  INITIAL_CHAPTERS,
  INITIAL_GLOSSARY,
  INITIAL_PROGRESS,
  INITIAL_SERIES,
} from "@/lib/mock-data";
import { padChapterFolder, slugifyDriveFolder } from "@/lib/format";

const STORAGE_KEY = "kuroshelf_manga_store_v1";

interface PersistedState {
  series: Series[];
  chapters: Chapter[];
  progress: ReadingProgress[];
  glossary: GlossaryTerm[];
  readerSettings: ReaderSettings;
  rootFolderId: string;
}

const DEFAULT_READER_SETTINGS: ReaderSettings = {
  defaultWidth: 820,
  verticalGap: 0,
  showRawToggle: true,
  preloadCount: 3,
};

const DEFAULT_STATE: PersistedState = {
  series: INITIAL_SERIES,
  chapters: INITIAL_CHAPTERS,
  progress: INITIAL_PROGRESS,
  glossary: INITIAL_GLOSSARY,
  readerSettings: DEFAULT_READER_SETTINGS,
  rootFolderId: "1MangaLibrary_Root_DemoID",
};

const COVER_PALETTES: CoverStyle[] = [
  {
    primary: "#1f2033",
    secondary: "#0e0f19",
    accent: "#f05252",
    badgeText: "NEW",
    jpKanji: "新刊",
    pattern: "sunburst",
  },
  {
    primary: "#15262e",
    secondary: "#0b1216",
    accent: "#38bdf8",
    badgeText: "MANGA",
    jpKanji: "物語",
    pattern: "grid",
  },
  {
    primary: "#2a1f18",
    secondary: "#120d09",
    accent: "#f59e0b",
    badgeText: "TRANSLATED",
    jpKanji: "翻訳",
    pattern: "waves",
  },
  {
    primary: "#172922",
    secondary: "#0a120f",
    accent: "#34d399",
    badgeText: "SPECIAL",
    jpKanji: "特編",
    pattern: "halftone",
  },
];

interface MangaStoreContextValue {
  hydrated: boolean;
  series: Series[];
  chapters: Chapter[];
  progress: ReadingProgress[];
  glossary: GlossaryTerm[];
  readerSettings: ReaderSettings;
  rootFolderId: string;
  getSeriesById: (id: string) => Series | undefined;
  getChaptersBySeries: (seriesId: string) => Chapter[];
  getProgressBySeries: (seriesId: string) => ReadingProgress | undefined;
  getPagesByChapter: (chapter: Chapter) => MangaPage[];
  getGlossaryBySeries: (seriesId: string) => GlossaryTerm[];
  addSeries: (input: {
    title: string;
    altTitle: string;
    description: string;
    tags: string[];
    status: SeriesStatus;
    defaultReadMode: ReadMode;
    driveFolderId?: string;
  }) => Series;
  updateSeries: (id: string, patch: Partial<Series>) => void;
  deleteSeries: (id: string) => void;
  addChapter: (input: {
    seriesId: string;
    chapterNumber: number;
    title: string;
    isDraft: boolean;
    pages: Array<{
      fileName: string;
      width: number;
      height: number;
      fileSizeBytes: number;
      previewUrl?: string;
      mimeType?: string;
    }>;
  }) => Chapter;
  toggleChapterRead: (chapterId: string) => void;
  toggleChapterDraft: (chapterId: string) => void;
  deleteChapter: (chapterId: string) => void;
  saveProgress: (
    seriesId: string,
    chapterId: string,
    pageNumber: number,
    scrollRatio?: number
  ) => void;
  addGlossaryTerm: (term: Omit<GlossaryTerm, "id">) => void;
  deleteGlossaryTerm: (id: string) => void;
  updateReaderSettings: (patch: Partial<ReaderSettings>) => void;
  setRootFolderId: (id: string) => void;
  resetDemoData: () => void;
}

const MangaStoreContext = createContext<MangaStoreContextValue | null>(null);

export function MangaStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  // Keep in-memory preview blobs for real images uploaded during this session
  const [sessionPages, setSessionPages] = useState<Record<string, MangaPage[]>>(
    {}
  );

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState((prev) => ({
            series: Array.isArray(parsed.series) ? parsed.series : prev.series,
            chapters: Array.isArray(parsed.chapters)
              ? parsed.chapters
              : prev.chapters,
            progress: Array.isArray(parsed.progress)
              ? parsed.progress
              : prev.progress,
            glossary: Array.isArray(parsed.glossary)
              ? parsed.glossary
              : prev.glossary,
            readerSettings: parsed.readerSettings
              ? { ...DEFAULT_READER_SETTINGS, ...parsed.readerSettings }
              : prev.readerSettings,
            rootFolderId:
              typeof parsed.rootFolderId === "string"
                ? parsed.rootFolderId
                : prev.rootFolderId,
          }));
        }
      } catch {
        // Ignore malformed localStorage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota exceeded or disabled storage
    }
  }, [state, hydrated]);

  const getSeriesById = useCallback(
    (id: string) => state.series.find((s) => s.id === id),
    [state.series]
  );

  const getChaptersBySeries = useCallback(
    (seriesId: string) =>
      state.chapters
        .filter((c) => c.seriesId === seriesId)
        .sort((a, b) => b.chapterNumber - a.chapterNumber),
    [state.chapters]
  );

  const getProgressBySeries = useCallback(
    (seriesId: string) => state.progress.find((p) => p.seriesId === seriesId),
    [state.progress]
  );

  const getPagesByChapter = useCallback(
    (chapter: Chapter) => {
      if (sessionPages[chapter.id]) {
        return sessionPages[chapter.id];
      }
      return buildDemoPages(chapter);
    },
    [sessionPages]
  );

  const getGlossaryBySeries = useCallback(
    (seriesId: string) =>
      state.glossary.filter((term) => term.seriesId === seriesId),
    [state.glossary]
  );

  const addSeries: MangaStoreContextValue["addSeries"] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = `${slugifyDriveFolder(input.title)}-${Date.now().toString(36).slice(-4)}`;
      const palette =
        COVER_PALETTES[Math.floor(Math.random() * COVER_PALETTES.length)];
      const newSeries: Series = {
        id,
        title: input.title.trim(),
        altTitle: input.altTitle.trim() || "Untitled Original",
        description:
          input.description.trim() || "ยังไม่มีเรื่องย่อ — กดแก้ไขเพื่อเพิ่มได้",
        tags: input.tags.length > 0 ? input.tags : ["แปลเอง"],
        status: input.status,
        defaultReadMode: input.defaultReadMode,
        driveFolderId:
          input.driveFolderId?.trim() || `drive_folder_${id.slice(0, 14)}`,
        coverDriveId: `cover_${id.slice(0, 12)}`,
        coverStyle: palette,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, series: [newSeries, ...prev.series] }));
      return newSeries;
    },
    []
  );

  const updateSeries = useCallback((id: string, patch: Partial<Series>) => {
    setState((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === id
          ? { ...s, ...patch, updatedAt: new Date().toISOString() }
          : s
      ),
    }));
  }, []);

  const deleteSeries = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      series: prev.series.filter((s) => s.id !== id),
      chapters: prev.chapters.filter((c) => c.seriesId !== id),
      progress: prev.progress.filter((p) => p.seriesId !== id),
      glossary: prev.glossary.filter((g) => g.seriesId !== id),
    }));
  }, []);

  const addChapter: MangaStoreContextValue["addChapter"] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const chapterId = `${input.seriesId}-ch-${String(input.chapterNumber).replace(".", "-")}-${Date.now().toString(36).slice(-3)}`;
      const newChapter: Chapter = {
        id: chapterId,
        seriesId: input.seriesId,
        chapterNumber: input.chapterNumber,
        title: input.title.trim(),
        driveFolderId: `drive_${padChapterFolder(input.chapterNumber)}_${chapterId.slice(-4)}`,
        isDraft: input.isDraft,
        isRead: false,
        pageCount: input.pages.length || 4,
        createdAt: now,
        updatedAt: now,
      };

      if (input.pages.length > 0) {
        const builtPages: MangaPage[] = input.pages.map((p, idx) => ({
          id: `${chapterId}-p-${idx + 1}`,
          chapterId,
          pageOrder: idx + 1,
          fileName: p.fileName,
          driveFileId: `drive_file_${chapterId}_${idx + 1}`,
          mimeType: p.mimeType || "image/webp",
          width: p.width,
          height: p.height,
          fileSizeBytes: p.fileSizeBytes,
          previewUrl: p.previewUrl,
          translatedLines: [
            `หน้าที่ ${idx + 1} (${p.fileName})`,
            "อัปโหลดตัวอย่างพร้อมใช้แล้ว",
          ],
          rawLines: [`ページ ${idx + 1}`, "プレビュー画像"],
          updatedAt: now,
        }));
        setSessionPages((prev) => ({ ...prev, [chapterId]: builtPages }));
      }

      setState((prev) => ({
        ...prev,
        chapters: [newChapter, ...prev.chapters],
        series: prev.series.map((s) =>
          s.id === input.seriesId ? { ...s, updatedAt: now } : s
        ),
      }));

      return newChapter;
    },
    []
  );

  const toggleChapterRead = useCallback((chapterId: string) => {
    setState((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === chapterId ? { ...c, isRead: !c.isRead } : c
      ),
    }));
  }, []);

  const toggleChapterDraft = useCallback((chapterId: string) => {
    setState((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === chapterId
          ? { ...c, isDraft: !c.isDraft, updatedAt: new Date().toISOString() }
          : c
      ),
    }));
  }, []);

  const deleteChapter = useCallback((chapterId: string) => {
    setState((prev) => ({
      ...prev,
      chapters: prev.chapters.filter((c) => c.id !== chapterId),
      progress: prev.progress.filter((p) => p.chapterId !== chapterId),
    }));
  }, []);

  const saveProgress = useCallback(
    (
      seriesId: string,
      chapterId: string,
      pageNumber: number,
      scrollRatio = 0
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const exists = prev.progress.some((p) => p.seriesId === seriesId);
        const updatedProgress = exists
          ? prev.progress.map((p) =>
              p.seriesId === seriesId
                ? {
                    seriesId,
                    chapterId,
                    pageNumber,
                    scrollRatio,
                    updatedAt: now,
                  }
                : p
            )
          : [
              {
                seriesId,
                chapterId,
                pageNumber,
                scrollRatio,
                updatedAt: now,
              },
              ...prev.progress,
            ];
        return { ...prev, progress: updatedProgress };
      });
    },
    []
  );

  const addGlossaryTerm = useCallback((term: Omit<GlossaryTerm, "id">) => {
    const newTerm: GlossaryTerm = {
      ...term,
      id: `gl-${Date.now().toString(36)}`,
    };
    setState((prev) => ({ ...prev, glossary: [newTerm, ...prev.glossary] }));
  }, []);

  const deleteGlossaryTerm = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      glossary: prev.glossary.filter((t) => t.id !== id),
    }));
  }, []);

  const updateReaderSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setState((prev) => ({
      ...prev,
      readerSettings: { ...prev.readerSettings, ...patch },
    }));
  }, []);

  const setRootFolderId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, rootFolderId: id.trim() }));
  }, []);

  const resetDemoData = useCallback(() => {
    setSessionPages({});
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<MangaStoreContextValue>(
    () => ({
      hydrated,
      series: state.series,
      chapters: state.chapters,
      progress: state.progress,
      glossary: state.glossary,
      readerSettings: state.readerSettings,
      rootFolderId: state.rootFolderId,
      getSeriesById,
      getChaptersBySeries,
      getProgressBySeries,
      getPagesByChapter,
      getGlossaryBySeries,
      addSeries,
      updateSeries,
      deleteSeries,
      addChapter,
      toggleChapterRead,
      toggleChapterDraft,
      deleteChapter,
      saveProgress,
      addGlossaryTerm,
      deleteGlossaryTerm,
      updateReaderSettings,
      setRootFolderId,
      resetDemoData,
    }),
    [
      hydrated,
      state,
      getSeriesById,
      getChaptersBySeries,
      getProgressBySeries,
      getPagesByChapter,
      getGlossaryBySeries,
      addSeries,
      updateSeries,
      deleteSeries,
      addChapter,
      toggleChapterRead,
      toggleChapterDraft,
      deleteChapter,
      saveProgress,
      addGlossaryTerm,
      deleteGlossaryTerm,
      updateReaderSettings,
      setRootFolderId,
      resetDemoData,
    ]
  );

  return (
    <MangaStoreContext.Provider value={value}>
      {children}
    </MangaStoreContext.Provider>
  );
}

export function useMangaStore(): MangaStoreContextValue {
  const ctx = useContext(MangaStoreContext);
  if (!ctx) {
    throw new Error("useMangaStore must be used inside MangaStoreProvider");
  }
  return ctx;
}
