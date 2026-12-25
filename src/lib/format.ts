import type { ReadMode, SeriesStatus } from "@/types/manga";

export const STATUS_LABELS: Record<SeriesStatus, string> = {
  ongoing: "กำลังแปล",
  completed: "จบแล้ว",
  hiatus: "ดองไว้",
};

export const STATUS_COLORS: Record<
  SeriesStatus,
  { bg: string; text: string; dot: string; border: string }
> = {
  ongoing: {
    bg: "bg-emerald-500/12",
    text: "text-emerald-300",
    dot: "bg-emerald-400",
    border: "border-emerald-500/25",
  },
  completed: {
    bg: "bg-sky-500/12",
    text: "text-sky-300",
    dot: "bg-sky-400",
    border: "border-sky-500/25",
  },
  hiatus: {
    bg: "bg-amber-500/12",
    text: "text-amber-300",
    dot: "bg-amber-400",
    border: "border-amber-500/25",
  },
};

export const READ_MODE_LABELS: Record<ReadMode, string> = {
  vertical: "เลื่อนแนวตั้ง",
  paged_rtl: "เปิดหน้า ขวา → ซ้าย",
  paged_ltr: "เปิดหน้า ซ้าย → ขวา",
};

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 100 || exponent === 0 ? Math.round(value) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatChapterNumber(num: number): string {
  return Number.isInteger(num) ? String(num) : num.toString();
}

export function formatAbsoluteDate(iso: string): string {
  return new Date(iso).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  });
}

export function formatRelativeDate(iso: string, nowMs?: number): string {
  if (nowMs === undefined) {
    return formatAbsoluteDate(iso);
  }
  const diffMs = nowMs - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "เมื่อสักครู่";
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชม.ที่แล้ว`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} วันที่แล้ว`;
  return formatAbsoluteDate(iso);
}

export function slugifyDriveFolder(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9ก-๙]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "series";
}

export function padChapterFolder(chapterNumber: number): string {
  const intPart = Math.floor(chapterNumber).toString().padStart(4, "0");
  const decimal = chapterNumber % 1 !== 0 ? `_${String(chapterNumber).split(".")[1]}` : "";
  return `ch_${intPart}${decimal}`;
}
