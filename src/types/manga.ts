export type SeriesStatus = "ongoing" | "completed" | "hiatus";

export type ReadMode = "vertical" | "paged_rtl" | "paged_ltr";

export type CoverStyle = {
  primary: string;
  secondary: string;
  accent: string;
  badgeText: string;
  jpKanji: string;
  pattern: "diagonal" | "sunburst" | "grid" | "halftone" | "waves" | "stripes";
};

export interface Series {
  id: string;
  title: string;
  altTitle: string;
  description: string;
  tags: string[];
  status: SeriesStatus;
  defaultReadMode: ReadMode;
  driveFolderId: string;
  coverDriveId: string;
  coverStyle: CoverStyle;
  /** Real drive cover URL via /api/drive/[fileId] when synced in live mode. */
  coverImageUrl?: string;
  updatedAt: string;
  createdAt: string;
}

export interface Chapter {
  id: string;
  seriesId: string;
  chapterNumber: number;
  title: string;
  driveFolderId: string;
  isDraft: boolean;
  isRead: boolean;
  pageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MangaPage {
  id: string;
  chapterId: string;
  pageOrder: number;
  fileName: string;
  driveFileId: string;
  rawDriveFileId?: string;
  mimeType: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  /** Optional real preview data URL (used for pages uploaded in the browser demo). */
  previewUrl?: string;
  /** Optional Japanese/original bubble text for the demo Raw vs Translated toggle. */
  rawLines?: string[];
  /** Optional Thai bubble text for the demo Reader. */
  translatedLines?: string[];
  updatedAt: string;
}

export interface ReadingProgress {
  seriesId: string;
  chapterId: string;
  pageNumber: number;
  scrollRatio: number;
  updatedAt: string;
}

export interface GlossaryTerm {
  id: string;
  seriesId: string;
  original: string;
  thai: string;
  category: "character" | "term" | "pronoun" | "place";
  note: string;
}

export interface ReaderSettings {
  defaultWidth: number;
  verticalGap: number;
  showRawToggle: boolean;
  preloadCount: number;
}
