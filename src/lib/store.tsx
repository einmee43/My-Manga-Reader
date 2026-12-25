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
import {
  createSupabaseBrowserClient,
  isSupabaseClientConfigured,
} from "@/lib/supabase/client";

const STORAGE_KEY = "kuroshelf_manga_store_v1";
const GUEST_PROGRESS_KEY = "kuroshelf_guest_progress_v1";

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

const EMPTY_STATE: PersistedState = {
  series: [],
  chapters: [],
  progress: [],
  glossary: [],
  readerSettings: DEFAULT_READER_SETTINGS,
  rootFolderId: "1G2NBw2oEiA8dRcse_5jNqTVAs30Xwa7W",
};

const COVER_PALETTES: CoverStyle[] = [
  {
    primary: "#1f2033",
    secondary: "#0e0f19",
    accent: "#f05252",
    badgeText: "MANGA",
    jpKanji: "漫画",
    pattern: "sunburst",
  },
  {
    primary: "#15262e",
    secondary: "#0b1216",
    accent: "#38bdf8",
    badgeText: "SERIES",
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

function paletteFromDb(
  accent?: string | null,
  kanji?: string | null,
  badge?: string | null,
  seed?: string
): CoverStyle {
  const hash = (seed ?? "").split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const base = COVER_PALETTES[hash % COVER_PALETTES.length];
  return {
    ...base,
    accent: accent || base.accent,
    jpKanji: kanji || base.jpKanji,
    badgeText: badge || base.badgeText,
  };
}

interface MangaStoreContextValue {
  hydrated: boolean;
  /** True when authenticated with Supabase Auth & reading/writing live DB (owner). */
  isLiveMode: boolean;
  /** True when viewing real published catalog from Supabase as a guest/friend (read-only). */
  isPublicCatalog: boolean;
  userEmail: string | null;
  userId: string | null;
  loadingLive: boolean;
  series: Series[];
  chapters: Chapter[];
  progress: ReadingProgress[];
  glossary: GlossaryTerm[];
  readerSettings: ReaderSettings;
  rootFolderId: string;
  refreshLiveData: () => Promise<void>;
  getSeriesById: (id: string) => Series | undefined;
  getChaptersBySeries: (seriesId: string) => Chapter[];
  getProgressBySeries: (seriesId: string) => ReadingProgress | undefined;
  getPagesByChapter: (chapter: Chapter) => MangaPage[];
  loadPagesForChapter: (chapter: Chapter) => Promise<MangaPage[]>;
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
    driveFolderId?: string;
    pages: Array<{
      fileName: string;
      width: number;
      height: number;
      fileSizeBytes: number;
      previewUrl?: string;
      mimeType?: string;
      driveFileId?: string;
    }>;
  }) => Promise<Chapter>;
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
  const [state, setState] = useState<PersistedState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isPublicCatalog, setIsPublicCatalog] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [sessionPages, setSessionPages] = useState<Record<string, MangaPage[]>>(
    {}
  );

  const loadPublicSnapshot = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/public/library", { cache: "no-store" });
      if (!res.ok) return false;
      const payload = (await res.json()) as {
        configured?: boolean;
        series?: Array<Record<string, unknown>>;
        chapters?: Array<Record<string, unknown>>;
      };
      if (!payload.configured) return false;

      const mappedSeries: Series[] = (payload.series ?? []).map((row) => ({
        id: row.id as string,
        title: row.title as string,
        altTitle: (row.alt_title as string) || "",
        description: (row.description as string) || "",
        tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
        status: (row.status as SeriesStatus) || "ongoing",
        defaultReadMode: (row.default_read_mode as ReadMode) || "paged_rtl",
        driveFolderId: "",
        coverDriveId: (row.cover_drive_id as string) || "",
        coverImageUrl: row.cover_drive_id
          ? `/api/drive/${row.cover_drive_id as string}`
          : undefined,
        coverStyle: paletteFromDb(
          row.cover_accent as string | null,
          row.cover_kanji as string | null,
          row.cover_badge as string | null,
          row.id as string
        ),
        createdAt: row.created_at as string,
        updatedAt: row.updated_at as string,
      }));

      const mappedChapters: Chapter[] = (payload.chapters ?? []).map((row) => ({
        id: row.id as string,
        seriesId: row.series_id as string,
        chapterNumber: Number(row.chapter_number),
        title: (row.title as string) || "",
        driveFolderId: "",
        isDraft: false,
        isRead: false,
        pageCount: Number(row.page_count ?? 0),
        createdAt: row.created_at as string,
        updatedAt: row.updated_at as string,
      }));

      let guestProgress: ReadingProgress[] = [];
      try {
        const rawGuest = window.localStorage.getItem(GUEST_PROGRESS_KEY);
        if (rawGuest) {
          const parsed = JSON.parse(rawGuest) as ReadingProgress[];
          if (Array.isArray(parsed)) guestProgress = parsed;
        }
      } catch {
        // ignore
      }

      setIsLiveMode(false);
      setIsPublicCatalog(true);
      setUserId(null);
      setUserEmail(null);
      setState((prev) => ({
        ...prev,
        series: mappedSeries,
        chapters: mappedChapters,
        progress: guestProgress,
        glossary: [],
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const loadLiveSnapshot = useCallback(async (uid: string, email: string | null) => {
    setLoadingLive(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const [seriesRes, chaptersRes, progressRes, glossaryRes] =
        await Promise.all([
          supabase
            .from("series")
            .select("*")
            .order("updated_at", { ascending: false }),
          supabase
            .from("chapters")
            .select("*")
            .order("chapter_number", { ascending: false }),
          supabase.from("reading_progress").select("*"),
          supabase
            .from("glossary_terms")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (seriesRes.error) {
        console.warn("Supabase series load warning:", seriesRes.error.message);
        return;
      }

      const mappedSeries: Series[] = (seriesRes.data ?? []).map((row) => ({
        id: row.id as string,
        title: row.title as string,
        altTitle: (row.alt_title as string) || "",
        description: (row.description as string) || "",
        tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
        status: (row.status as SeriesStatus) || "ongoing",
        defaultReadMode: (row.default_read_mode as ReadMode) || "paged_rtl",
        driveFolderId: row.drive_folder_id as string,
        coverDriveId: (row.cover_drive_id as string) || "",
        coverImageUrl: row.cover_drive_id
          ? `/api/drive/${row.cover_drive_id}`
          : undefined,
        coverStyle: paletteFromDb(
          row.cover_accent as string | null,
          row.cover_kanji as string | null,
          row.cover_badge as string | null,
          row.id as string
        ),
        createdAt: row.created_at as string,
        updatedAt: row.updated_at as string,
      }));

      const mappedChapters: Chapter[] = (chaptersRes.data ?? []).map((row) => ({
        id: row.id as string,
        seriesId: row.series_id as string,
        chapterNumber: Number(row.chapter_number),
        title: (row.title as string) || "",
        driveFolderId: row.drive_folder_id as string,
        isDraft: Boolean(row.is_draft),
        isRead: Boolean(row.is_read),
        pageCount: Number(row.page_count ?? 0),
        createdAt: row.created_at as string,
        updatedAt: row.updated_at as string,
      }));

      const mappedProgress: ReadingProgress[] = (progressRes.data ?? []).map(
        (row) => ({
          seriesId: row.series_id as string,
          chapterId: row.chapter_id as string,
          pageNumber: Number(row.page_number ?? 1),
          scrollRatio: Number(row.scroll_ratio ?? 0),
          updatedAt: row.updated_at as string,
        })
      );

      const mappedGlossary: GlossaryTerm[] = (glossaryRes.data ?? []).map(
        (row) => ({
          id: row.id as string,
          seriesId: row.series_id as string,
          original: row.original as string,
          thai: row.thai as string,
          category: (row.category as GlossaryTerm["category"]) || "term",
          note: (row.note as string) || "",
        })
      );

      setIsLiveMode(true);
      setIsPublicCatalog(false);
      setUserId(uid);
      setUserEmail(email);
      setState((prev) => ({
        ...prev,
        series: mappedSeries,
        chapters: mappedChapters,
        progress: mappedProgress,
        glossary: mappedGlossary,
      }));
    } finally {
      setLoadingLive(false);
      setHydrated(true);
    }
  }, []);

  const refreshLiveData = useCallback(async () => {
    if (!isSupabaseClientConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await loadLiveSnapshot(user.id, user.email ?? null);
    }
  }, [loadLiveSnapshot]);

  // Initial hydration: owner Supabase Auth -> public read-only catalog -> demo fallback
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void (async () => {
        if (isSupabaseClientConfigured()) {
          try {
            const supabase = createSupabaseBrowserClient();
            const {
              data: { user },
            } = await supabase.auth.getUser();
            if (user) {
              await loadLiveSnapshot(user.id, user.email ?? null);
              return;
            }
          } catch {
            // Fall through to public catalog
          }
        }

        // Load real published catalog for friends/guests without login
        const loadedPublic = await loadPublicSnapshot();
        if (loadedPublic) {
          setHydrated(true);
          return;
        }

        try {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<PersistedState>;
            setState({
              series: Array.isArray(parsed.series)
                ? parsed.series
                : INITIAL_SERIES,
              chapters: Array.isArray(parsed.chapters)
                ? parsed.chapters
                : INITIAL_CHAPTERS,
              progress: Array.isArray(parsed.progress)
                ? parsed.progress
                : INITIAL_PROGRESS,
              glossary: Array.isArray(parsed.glossary)
                ? parsed.glossary
                : INITIAL_GLOSSARY,
              readerSettings: parsed.readerSettings
                ? { ...DEFAULT_READER_SETTINGS, ...parsed.readerSettings }
                : DEFAULT_READER_SETTINGS,
              rootFolderId:
                typeof parsed.rootFolderId === "string"
                  ? parsed.rootFolderId
                  : EMPTY_STATE.rootFolderId,
            });
          } else {
            setState({
              series: INITIAL_SERIES,
              chapters: INITIAL_CHAPTERS,
              progress: INITIAL_PROGRESS,
              glossary: INITIAL_GLOSSARY,
              readerSettings: DEFAULT_READER_SETTINGS,
              rootFolderId: EMPTY_STATE.rootFolderId,
            });
          }
        } catch {
          setState({
            series: INITIAL_SERIES,
            chapters: INITIAL_CHAPTERS,
            progress: INITIAL_PROGRESS,
            glossary: INITIAL_GLOSSARY,
            readerSettings: DEFAULT_READER_SETTINGS,
            rootFolderId: EMPTY_STATE.rootFolderId,
          });
        } finally {
          setHydrated(true);
        }
      })();
    }, 0);

    return () => window.clearTimeout(timerId);
  }, [loadLiveSnapshot, loadPublicSnapshot]);

  // Listen to auth changes (login / logout)
  useEffect(() => {
    if (!isSupabaseClientConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void loadLiveSnapshot(session.user.id, session.user.email ?? null);
      } else if (isLiveMode) {
        setSessionPages({});
        void loadPublicSnapshot();
      }
    });
    return () => subscription.unsubscribe();
  }, [isLiveMode, loadLiveSnapshot, loadPublicSnapshot]);

  // Persist demo state OR guest reading progress to localStorage
  useEffect(() => {
    if (!hydrated || isLiveMode) return;
    try {
      if (isPublicCatalog) {
        window.localStorage.setItem(
          GUEST_PROGRESS_KEY,
          JSON.stringify(state.progress)
        );
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // ignore
    }
  }, [state, hydrated, isLiveMode, isPublicCatalog]);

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
      if (isLiveMode || isPublicCatalog) {
        return [];
      }
      return buildDemoPages(chapter);
    },
    [sessionPages, isLiveMode, isPublicCatalog]
  );

  const loadPagesForChapter = useCallback(
    async (chapter: Chapter): Promise<MangaPage[]> => {
      if (!isLiveMode && !isPublicCatalog) {
        return sessionPages[chapter.id] ?? buildDemoPages(chapter);
      }

      if (isPublicCatalog && !isLiveMode) {
        const res = await fetch(
          `/api/public/chapters/${encodeURIComponent(chapter.id)}/pages`,
          { cache: "no-store" }
        );
        if (!res.ok) return [];
        const payload = (await res.json()) as {
          pages?: Array<Record<string, unknown>>;
        };
        const mapped: MangaPage[] = (payload.pages ?? []).map((row) => {
          const updatedAt = row.updated_at as string;
          const v = encodeURIComponent(updatedAt);
          const driveId = row.drive_file_id as string;
          return {
            id: row.id as string,
            chapterId: row.chapter_id as string,
            pageOrder: Number(row.page_order),
            fileName: row.file_name as string,
            driveFileId: driveId,
            mimeType: (row.mime_type as string) || "image/webp",
            width: Number(row.width ?? 1080),
            height: Number(row.height ?? 1520),
            fileSizeBytes: Number(row.file_size_bytes ?? 0),
            previewUrl: `/api/drive/${driveId}?v=${v}`,
            updatedAt,
          };
        });
        setSessionPages((prev) => ({ ...prev, [chapter.id]: mapped }));
        return mapped;
      }

      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("pages")
        .select("*")
        .eq("chapter_id", chapter.id)
        .order("page_order", { ascending: true });

      if (error || !data) {
        return sessionPages[chapter.id] ?? [];
      }

      const mapped: MangaPage[] = data.map((row) => {
        const updatedAt = row.updated_at as string;
        const v = encodeURIComponent(updatedAt);
        const driveId = row.drive_file_id as string;
        return {
          id: row.id as string,
          chapterId: row.chapter_id as string,
          pageOrder: Number(row.page_order),
          fileName: row.file_name as string,
          driveFileId: driveId,
          rawDriveFileId: (row.raw_drive_file_id as string) || undefined,
          mimeType: (row.mime_type as string) || "image/webp",
          width: Number(row.width ?? 1080),
          height: Number(row.height ?? 1520),
          fileSizeBytes: Number(row.file_size_bytes ?? 0),
          previewUrl: `/api/drive/${driveId}?v=${v}`,
          updatedAt,
        };
      });

      setSessionPages((prev) => ({ ...prev, [chapter.id]: mapped }));
      return mapped;
    },
    [isLiveMode, isPublicCatalog, sessionPages]
  );

  const getGlossaryBySeries = useCallback(
    (seriesId: string) =>
      state.glossary.filter((term) => term.seriesId === seriesId),
    [state.glossary]
  );

  const addSeries: MangaStoreContextValue["addSeries"] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const slug = slugifyDriveFolder(input.title);
      const tempId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${slug}-${Date.now().toString(36)}`;
      const palette =
        COVER_PALETTES[Math.floor(Math.random() * COVER_PALETTES.length)];
      const folderId =
        input.driveFolderId?.trim() || `pending_${slug}_${Date.now().toString(36)}`;

      const newSeries: Series = {
        id: tempId,
        title: input.title.trim(),
        altTitle: input.altTitle.trim() || "",
        description: input.description.trim() || "",
        tags: input.tags.length > 0 ? input.tags : ["แปลเอง"],
        status: input.status,
        defaultReadMode: input.defaultReadMode,
        driveFolderId: folderId,
        coverDriveId: "",
        coverStyle: palette,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, series: [newSeries, ...prev.series] }));

      if (isLiveMode && userId) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          const { data } = await supabase
            .from("series")
            .insert({
              id: tempId,
              owner_id: userId,
              slug,
              title: newSeries.title,
              alt_title: newSeries.altTitle,
              description: newSeries.description,
              tags: newSeries.tags,
              status: newSeries.status,
              default_read_mode: newSeries.defaultReadMode,
              drive_folder_id: folderId,
              cover_accent: palette.accent,
              cover_kanji: palette.jpKanji,
              cover_badge: palette.badgeText,
            })
            .select("id")
            .single();
          if (data) await refreshLiveData();
        })();
      }
      return newSeries;
    },
    [isLiveMode, userId, refreshLiveData]
  );

  const updateSeries = useCallback(
    (id: string, patch: Partial<Series>) => {
      setState((prev) => ({
        ...prev,
        series: prev.series.map((s) =>
          s.id === id
            ? { ...s, ...patch, updatedAt: new Date().toISOString() }
            : s
        ),
      }));

      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          const dbPatch: Record<string, unknown> = {};
          if (patch.title !== undefined) dbPatch.title = patch.title;
          if (patch.altTitle !== undefined) dbPatch.alt_title = patch.altTitle;
          if (patch.description !== undefined)
            dbPatch.description = patch.description;
          if (patch.tags !== undefined) dbPatch.tags = patch.tags;
          if (patch.status !== undefined) dbPatch.status = patch.status;
          if (patch.defaultReadMode !== undefined)
            dbPatch.default_read_mode = patch.defaultReadMode;
          if (patch.driveFolderId !== undefined)
            dbPatch.drive_folder_id = patch.driveFolderId;
          await supabase.from("series").update(dbPatch).eq("id", id);
        })();
      }
    },
    [isLiveMode]
  );

  const deleteSeries = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        series: prev.series.filter((s) => s.id !== id),
        chapters: prev.chapters.filter((c) => c.seriesId !== id),
        progress: prev.progress.filter((p) => p.seriesId !== id),
        glossary: prev.glossary.filter((g) => g.seriesId !== id),
      }));
      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase.from("series").delete().eq("id", id);
        })();
      }
    },
    [isLiveMode]
  );

  const addChapter: MangaStoreContextValue["addChapter"] = useCallback(
    async (input) => {
      const now = new Date().toISOString();
      const chFolderId =
        input.driveFolderId?.trim() ||
        `drive_${padChapterFolder(input.chapterNumber)}_${Date.now().toString(36)}`;
      let chapterId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${input.seriesId}-ch-${String(input.chapterNumber).replace(".", "-")}`;

      if (isLiveMode && userId) {
        const supabase = createSupabaseBrowserClient();
        const { data: insertedCh, error: chErr } = await supabase
          .from("chapters")
          .upsert(
            {
              owner_id: userId,
              series_id: input.seriesId,
              chapter_number: input.chapterNumber,
              title: input.title.trim(),
              drive_folder_id: chFolderId,
              is_draft: input.isDraft,
              page_count: input.pages.length,
            },
            { onConflict: "series_id,chapter_number" }
          )
          .select("id")
          .single();

        if (!chErr && insertedCh) {
          chapterId = insertedCh.id as string;
          const drivePages = input.pages.filter((p) => p.driveFileId);
          if (drivePages.length > 0) {
            await supabase.from("pages").upsert(
              drivePages.map((p, idx) => ({
                owner_id: userId,
                chapter_id: chapterId,
                page_order: idx + 1,
                file_name: p.fileName,
                drive_file_id: p.driveFileId,
                mime_type: p.mimeType || "image/webp",
                width: p.width || null,
                height: p.height || null,
                file_size_bytes: p.fileSizeBytes || null,
              })),
              { onConflict: "drive_file_id" }
            );
          }
          await refreshLiveData();
        }
      }

      const newChapter: Chapter = {
        id: chapterId,
        seriesId: input.seriesId,
        chapterNumber: input.chapterNumber,
        title: input.title.trim(),
        driveFolderId: chFolderId,
        isDraft: input.isDraft,
        isRead: false,
        pageCount: input.pages.length || (isLiveMode ? 0 : 4),
        createdAt: now,
        updatedAt: now,
      };

      if (input.pages.length > 0) {
        const builtPages: MangaPage[] = input.pages.map((p, idx) => ({
          id: `${chapterId}-p-${idx + 1}`,
          chapterId,
          pageOrder: idx + 1,
          fileName: p.fileName,
          driveFileId: p.driveFileId || `drive_file_${chapterId}_${idx + 1}`,
          mimeType: p.mimeType || "image/webp",
          width: p.width,
          height: p.height,
          fileSizeBytes: p.fileSizeBytes,
          previewUrl: p.driveFileId
            ? `/api/drive/${p.driveFileId}`
            : p.previewUrl,
          translatedLines: [
            `หน้าที่ ${idx + 1} (${p.fileName})`,
            "อัปโหลดตัวอย่างพร้อมใช้แล้ว",
          ],
          rawLines: [`ページ ${idx + 1}`, "プレビュー画像"],
          updatedAt: now,
        }));
        setSessionPages((prev) => ({ ...prev, [chapterId]: builtPages }));
      }

      if (!isLiveMode) {
        setState((prev) => ({
          ...prev,
          chapters: [newChapter, ...prev.chapters],
          series: prev.series.map((s) =>
            s.id === input.seriesId ? { ...s, updatedAt: now } : s
          ),
        }));
      }

      return newChapter;
    },
    [isLiveMode, userId, refreshLiveData]
  );

  const toggleChapterRead = useCallback(
    (chapterId: string) => {
      const target = state.chapters.find((c) => c.id === chapterId);
      const nextVal = target ? !target.isRead : true;
      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((c) =>
          c.id === chapterId ? { ...c, isRead: nextVal } : c
        ),
      }));
      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase
            .from("chapters")
            .update({ is_read: nextVal })
            .eq("id", chapterId);
        })();
      }
    },
    [isLiveMode, state.chapters]
  );

  const toggleChapterDraft = useCallback(
    (chapterId: string) => {
      const target = state.chapters.find((c) => c.id === chapterId);
      const nextVal = target ? !target.isDraft : false;
      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((c) =>
          c.id === chapterId
            ? { ...c, isDraft: nextVal, updatedAt: new Date().toISOString() }
            : c
        ),
      }));
      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase
            .from("chapters")
            .update({ is_draft: nextVal })
            .eq("id", chapterId);
        })();
      }
    },
    [isLiveMode, state.chapters]
  );

  const deleteChapter = useCallback(
    (chapterId: string) => {
      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.filter((c) => c.id !== chapterId),
        progress: prev.progress.filter((p) => p.chapterId !== chapterId),
      }));
      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase.from("chapters").delete().eq("id", chapterId);
        })();
      }
    },
    [isLiveMode]
  );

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
                ? { seriesId, chapterId, pageNumber, scrollRatio, updatedAt: now }
                : p
            )
          : [
              { seriesId, chapterId, pageNumber, scrollRatio, updatedAt: now },
              ...prev.progress,
            ];
        return { ...prev, progress: updatedProgress };
      });

      if (isLiveMode && userId) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase.from("reading_progress").upsert(
            {
              owner_id: userId,
              series_id: seriesId,
              chapter_id: chapterId,
              page_number: pageNumber,
              scroll_ratio: scrollRatio,
            },
            { onConflict: "owner_id,series_id" }
          );
        })();
      }
    },
    [isLiveMode, userId]
  );

  const addGlossaryTerm = useCallback(
    (term: Omit<GlossaryTerm, "id">) => {
      const tempId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `gl-${Date.now().toString(36)}`;
      const newTerm: GlossaryTerm = { ...term, id: tempId };
      setState((prev) => ({ ...prev, glossary: [newTerm, ...prev.glossary] }));
      if (isLiveMode && userId) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase.from("glossary_terms").insert({
            id: tempId,
            owner_id: userId,
            series_id: term.seriesId,
            original: term.original,
            thai: term.thai,
            category: term.category,
            note: term.note,
          });
        })();
      }
    },
    [isLiveMode, userId]
  );

  const deleteGlossaryTerm = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        glossary: prev.glossary.filter((t) => t.id !== id),
      }));
      if (isLiveMode) {
        void (async () => {
          const supabase = createSupabaseBrowserClient();
          await supabase.from("glossary_terms").delete().eq("id", id);
        })();
      }
    },
    [isLiveMode]
  );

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
    if (isLiveMode) return;
    setSessionPages({});
    setState({
      series: INITIAL_SERIES,
      chapters: INITIAL_CHAPTERS,
      progress: INITIAL_PROGRESS,
      glossary: INITIAL_GLOSSARY,
      readerSettings: DEFAULT_READER_SETTINGS,
      rootFolderId: EMPTY_STATE.rootFolderId,
    });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [isLiveMode]);

  const value = useMemo<MangaStoreContextValue>(
    () => ({
      hydrated,
      isLiveMode,
      isPublicCatalog,
      userEmail,
      userId,
      loadingLive,
      series: state.series,
      chapters: state.chapters,
      progress: state.progress,
      glossary: state.glossary,
      readerSettings: state.readerSettings,
      rootFolderId: state.rootFolderId,
      refreshLiveData,
      getSeriesById,
      getChaptersBySeries,
      getProgressBySeries,
      getPagesByChapter,
      loadPagesForChapter,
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
      isLiveMode,
      isPublicCatalog,
      userEmail,
      userId,
      loadingLive,
      state,
      refreshLiveData,
      getSeriesById,
      getChaptersBySeries,
      getProgressBySeries,
      getPagesByChapter,
      loadPagesForChapter,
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
