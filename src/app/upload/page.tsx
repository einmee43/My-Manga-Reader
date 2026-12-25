"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CloudUpload,
  FolderSync,
  FolderTree,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OwnerGate } from "@/components/OwnerGate";
import { useMangaStore } from "@/lib/store";
import { formatBytes, naturalCompare, padChapterFolder, slugifyDriveFolder } from "@/lib/format";
import {
  compressImageToWebP,
  type CompressedPageResult,
} from "@/lib/image-compress";

function UploadWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { series, rootFolderId, addChapter, isLiveMode, hydrated, refreshLiveData } =
    useMangaStore();

  const initialTab = searchParams.get("tab") === "sync" ? "sync" : "upload";
  const initialSeriesId = searchParams.get("series") || series[0]?.id || "";

  const [tab, setTab] = useState<"upload" | "sync">(initialTab);
  const [seriesId, setSeriesId] = useState(initialSeriesId);
  const [chapterNumber, setChapterNumber] = useState("13");
  const [title, setTitle] = useState("");
  const [isDraft, setIsDraft] = useState(false);
  const [maxWidth, setMaxWidth] = useState(1200);
  const [quality, setQuality] = useState(0.82);
  const [compressEnabled, setCompressEnabled] = useState(true);

  const [pages, setPages] = useState<CompressedPageResult[]>([]);
  const [processing, setProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<
    Array<{ seriesId: string; seriesTitle: string; folder: string; pages: number }>
  >([]);
  const [scanning, setScanning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectedSeries = series.find((s) => s.id === seriesId);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setProcessing(true);

    try {
      const files = Array.from(fileList)
        .filter((f) => f.type.startsWith("image/"))
        .sort((a, b) => naturalCompare(a.name, b.name));

      if (files.length === 0) {
        setErrorMsg("กรุณาเลือกไฟล์รูปภาพ (.jpg, .png, .webp)");
        return;
      }

      const results: CompressedPageResult[] = [];
      for (const file of files) {
        if (compressEnabled) {
          const compressed = await compressImageToWebP(file, maxWidth, quality);
          results.push(compressed);
        } else {
          results.push({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: file.size,
            width: 0,
            height: 0,
            mimeType: file.type || "image/jpeg",
            previewUrl: URL.createObjectURL(file),
            blob: file,
          });
        }
      }

      setPages((prev) =>
        [...prev, ...results].sort((a, b) =>
          naturalCompare(a.fileName, b.fileName)
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "ประมวลผลรูปไม่สำเร็จ"
      );
    } finally {
      setProcessing(false);
    }
  };

  const movePage = (index: number, direction: -1 | 1) => {
    setPages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removePage = (index: number) => {
    setPages((prev) => prev.filter((_, i) => i !== index));
  };

  const totalOriginal = pages.reduce((sum, p) => sum + p.originalSize, 0);
  const totalCompressed = pages.reduce((sum, p) => sum + p.compressedSize, 0);
  const savedPct =
    totalOriginal > 0
      ? Math.max(0, Math.round((1 - totalCompressed / totalOriginal) * 100))
      : 0;

  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const num = Number(chapterNumber);
    if (!selectedSeries || Number.isNaN(num) || num < 0) {
      setErrorMsg("กรุณาเลือกเรื่องและใส่เลขตอนที่ถูกต้อง");
      return;
    }

    setUploading(true);
    setUploadProgress(5);

    try {
      if (isLiveMode && pages.length > 0) {
        let seriesFolderId = selectedSeries.driveFolderId.startsWith("pending_")
          ? undefined
          : selectedSeries.driveFolderId;
        let chapterFolderId: string | undefined;
        const uploadedPages: Array<{
          fileName: string;
          width: number;
          height: number;
          fileSizeBytes: number;
          mimeType: string;
          driveFileId: string;
        }> = [];

        for (let i = 0; i < pages.length; i++) {
          const p = pages[i];
          const paddedName = `${String(i + 1).padStart(3, "0")}.webp`;
          const sessRes = await fetch("/api/drive/upload-session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              seriesFolderId,
              seriesTitle: selectedSeries.title,
              chapterFolderId,
              chapterNumber: num,
              fileName: paddedName,
              mimeType: p.mimeType,
              fileSize: p.blob.size,
            }),
          });
          const sess = (await sessRes.json()) as {
            uploadUrl?: string;
            seriesFolderId?: string;
            chapterFolderId?: string;
            error?: string;
          };
          if (!sessRes.ok || !sess.uploadUrl) {
            throw new Error(sess.error || "สร้าง Resumable Upload URL ไม่สำเร็จ");
          }

          seriesFolderId = sess.seriesFolderId;
          chapterFolderId = sess.chapterFolderId;

          const putRes = await fetch(sess.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": p.mimeType },
            body: p.blob,
          });
          if (!putRes.ok) {
            throw new Error(`อัปโหลดหน้า ${i + 1} ขึ้น Google Drive ไม่สำเร็จ`);
          }
          const uploadedFile = (await putRes.json()) as { id?: string };
          if (!uploadedFile.id) {
            throw new Error(`Google Drive ไม่คืน fileId สำหรับหน้า ${i + 1}`);
          }

          uploadedPages.push({
            fileName: paddedName,
            width: p.width || 1080,
            height: p.height || 1520,
            fileSizeBytes: p.compressedSize,
            mimeType: p.mimeType,
            driveFileId: uploadedFile.id,
          });

          setUploadProgress(Math.round(((i + 1) / pages.length) * 95));
        }

        const created = await addChapter({
          seriesId: selectedSeries.id,
          chapterNumber: num,
          title,
          isDraft,
          driveFolderId: chapterFolderId,
          pages: uploadedPages,
        });
        setUploadProgress(100);
        router.push(`/read/${selectedSeries.id}/${created.id}`);
        return;
      }

      // Demo / Preview mode
      await new Promise((r) => setTimeout(r, 220));
      setUploadProgress(55);
      await new Promise((r) => setTimeout(r, 220));
      setUploadProgress(100);

      const created = await addChapter({
        seriesId: selectedSeries.id,
        chapterNumber: num,
        title,
        isDraft,
        pages: pages.map((p) => ({
          fileName: p.fileName,
          width: p.width || 1080,
          height: p.height || 1520,
          fileSizeBytes: p.compressedSize,
          previewUrl: p.previewUrl,
          mimeType: p.mimeType,
        })),
      });
      router.push(`/read/${selectedSeries.id}/${created.id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "อัปโหลดตอนไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  };

  const handleScanDrive = async () => {
    setScanning(true);
    setSyncNotice(null);
    setErrorMsg(null);
    try {
      if (isLiveMode) {
        const res = await fetch("/api/drive/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        const data = (await res.json()) as {
          syncedSeries?: number;
          syncedChapters?: number;
          syncedPages?: number;
          error?: string;
        };
        if (!res.ok) {
          setErrorMsg(data.error || "Sync จาก Google Drive ไม่สำเร็จ");
          return;
        }
        await refreshLiveData();
        setSyncNotice(
          `Sync จริงสำเร็จ! พบเรื่องใหม่ ${data.syncedSeries ?? 0} • ตอนใหม่ ${data.syncedChapters ?? 0} • อัปเดตรูป ${data.syncedPages ?? 0} หน้า`
        );
        return;
      }

      await new Promise((r) => setTimeout(r, 600));
      const sampleA = series[0];
      const sampleB = series[1];
      setSyncResult(
        [
          sampleA
            ? {
                seriesId: sampleA.id,
                seriesTitle: sampleA.title,
                folder: "ch_0013",
                pages: 6,
              }
            : null,
          sampleB
            ? {
                seriesId: sampleB.id,
                seriesTitle: sampleB.title,
                folder: "ch_0009",
                pages: 5,
              }
            : null,
        ].filter((x): x is NonNullable<typeof x> => x !== null)
      );
    } finally {
      setScanning(false);
    }
  };

  const handleImportSynced = async (item: (typeof syncResult)[number]) => {
    const chNum = Number(item.folder.replace("ch_", ""));
    await addChapter({
      seriesId: item.seriesId,
      chapterNumber: chNum,
      title: `Sync จากโฟลเดอร์ ${item.folder}`,
      isDraft: false,
      pages: [],
    });
    setSyncResult((prev) =>
      prev.filter(
        (x) => !(x.seriesId === item.seriesId && x.folder === item.folder)
      )
    );
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#0b0d12]">
        <Navbar />
        <div className="p-16 text-center text-sm text-[#98a2b3]">
          กำลังตรวจสอบสิทธิ์...
        </div>
      </div>
    );
  }

  if (!isLiveMode) {
    return <OwnerGate title="หน้าอัปโหลด / Sync เฉพาะเจ้าของคลัง" />;
  }

  return (
    <div className="min-h-screen bg-[#0b0d12]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            อัปโหลดตอนใหม่ & Sync จาก Google Drive
          </h1>
          <p className="mt-1 text-sm text-[#98a2b3]">
            บีบอัดรูปเป็น WebP บนเครื่องคุณก่อนอัปโหลดจริง หรือวางไฟล์ใน Google
            Drive แล้วกด Sync
          </p>
        </div>

        {/* Mode switch */}
        <div className="mb-6 flex gap-2 rounded-2xl border border-[#23293a] bg-[#12151e] p-1.5 sm:w-fit">
          <button
            type="button"
            onClick={() => setTab("upload")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition sm:flex-none ${
              tab === "upload"
                ? "bg-[#f05252] text-white"
                : "text-[#98a2b3] hover:text-white"
            }`}
          >
            <CloudUpload className="h-4 w-4" />
            อัปโหลดผ่านเว็บ
          </button>
          <button
            type="button"
            onClick={() => setTab("sync")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition sm:flex-none ${
              tab === "sync"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-[#98a2b3] hover:text-white"
            }`}
          >
            <FolderSync className="h-4 w-4" />
            Sync จาก Google Drive
          </button>
        </div>

        {tab === "upload" ? (
          <form onSubmit={handleSubmitUpload} className="space-y-6">
            {/* Chapter meta */}
            <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
                    เลือกเรื่อง *
                  </label>
                  <select
                    required
                    value={seriesId}
                    onChange={(e) => setSeriesId(e.target.value)}
                    className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
                  >
                    {series.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
                    เลขตอน (รองรับ 10.5) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0"
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(e.target.value)}
                    className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
                    ชื่อตอน (เว้นว่างได้)
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น เงาที่ขอบฟ้า"
                    className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-[#d0d5dd]">
                    <input
                      type="checkbox"
                      checked={isDraft}
                      onChange={(e) => setIsDraft(e.target.checked)}
                      className="h-4 w-4 accent-[#f05252]"
                    />
                    บันทึกเป็นฉบับร่าง (กำลังแปล / QC)
                  </label>
                </div>
              </div>

              {selectedSeries && (
                <p className="mt-4 rounded-xl bg-[#0b0d12] px-3.5 py-2 font-mono text-[11px] text-[#98a2b3]">
                  ปลายทางใน Drive:{" "}
                  <span className="text-emerald-300">
                    /MangaLibrary/{slugifyDriveFolder(selectedSeries.title)}/
                    {padChapterFolder(Number(chapterNumber) || 1)}/
                  </span>
                </p>
              )}
            </section>

            {/* Client-side WebP Compression controls */}
            <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={compressEnabled}
                    onChange={(e) => setCompressEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#f05252]"
                  />
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      บีบอัดเป็น WebP ในเบราว์เซอร์ก่อนอัปโหลด
                    </p>
                    <p className="text-xs text-[#98a2b3]">
                      ลดขนาดไฟล์ 3–5 เท่า ช่วยประหยัด Vercel Bandwidth 100
                      GB/เดือน
                    </p>
                  </div>
                </label>

                {compressEnabled && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-2 text-[#d0d5dd]">
                      <span>กว้างสูงสุด</span>
                      <select
                        value={maxWidth}
                        onChange={(e) => setMaxWidth(Number(e.target.value))}
                        className="rounded-lg border border-[#23293a] bg-[#0b0d12] px-2 py-1 text-white"
                      >
                        <option value={1000}>1000px</option>
                        <option value={1200}>1200px</option>
                        <option value={1600}>1600px</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-[#d0d5dd]">
                      <span>คุณภาพ</span>
                      <select
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="rounded-lg border border-[#23293a] bg-[#0b0d12] px-2 py-1 text-white"
                      >
                        <option value={0.75}>75%</option>
                        <option value={0.82}>82%</option>
                        <option value={0.9}>90%</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </section>

            {/* Drag & Drop Area */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
                dragActive
                  ? "border-[#f05252] bg-[#f05252]/10"
                  : "border-[#2a3246] bg-[#12151e] hover:border-[#3c4661]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              {processing ? (
                <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-[#f05252]" />
              ) : (
                <ImagePlus className="mx-auto mb-3 h-8 w-8 text-[#98a2b3]" />
              )}
              <p className="text-sm font-semibold text-white">
                {processing
                  ? "กำลังแปลงและบีบอัดรูปเป็น WebP..."
                  : "ลากไฟล์รูปมังงะมาวางที่นี่ หรือคลิกเพื่อเลือกหลายไฟล์"}
              </p>
              <p className="mt-1 text-xs text-[#98a2b3]">
                รองรับ JPG / PNG / WebP • เรียงหน้าอัตโนมัติแบบ Natural Sort (1,
                2, 10) • ทดลองเลือกไฟล์จริงดูภาพและ % ที่ประหยัดได้ทันที
              </p>
            </section>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
                {errorMsg}
              </div>
            )}

            {/* Preview & Reorder Grid */}
            {pages.length > 0 && (
              <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      ลำดับหน้าทั้งหมด ({pages.length} หน้า)
                    </h2>
                    <p className="text-xs text-[#98a2b3]">
                      ขนาดรวม {formatBytes(totalOriginal)} →{" "}
                      <span className="font-semibold text-emerald-300">
                        {formatBytes(totalCompressed)}
                      </span>{" "}
                      {savedPct > 0 && `(ประหยัด ${savedPct}%)`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPages([])}
                    className="text-xs text-[#98a2b3] hover:text-red-400"
                  >
                    ล้างทั้งหมด
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                  {pages.map((p, idx) => (
                    <div
                      key={`${p.fileName}-${idx}`}
                      className="overflow-hidden rounded-xl border border-[#23293a] bg-[#0b0d12]"
                    >
                      <div className="relative aspect-[3/4] bg-[#181c28]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.previewUrl}
                          alt={p.fileName}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="p-2">
                        <p className="truncate font-mono text-[10px] text-[#d0d5dd]">
                          {p.fileName}
                        </p>
                        <p className="text-[10px] text-emerald-300">
                          {formatBytes(p.compressedSize)}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePage(idx, -1)}
                              className="rounded border border-[#23293a] p-1 text-[#98a2b3] hover:text-white disabled:opacity-30"
                              aria-label="ย้ายขึ้น"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === pages.length - 1}
                              onClick={() => movePage(idx, 1)}
                              className="rounded border border-[#23293a] p-1 text-[#98a2b3] hover:text-white disabled:opacity-30"
                              aria-label="ย้ายลง"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePage(idx)}
                            className="rounded border border-[#23293a] p-1 text-[#667085] hover:text-red-400"
                            aria-label="ลบหน้า"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Submit */}
            {uploading && (
              <div className="rounded-xl border border-[#23293a] bg-[#12151e] p-4">
                <div className="mb-1.5 flex justify-between text-xs text-[#d0d5dd]">
                  <span>จำลองอัปโหลดแบบ Resumable ไปที่ Google Drive...</span>
                  <span className="font-mono">{uploadProgress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#0b0d12]">
                  <div
                    className="h-full rounded-full bg-[#f05252] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#667085]">
                * ถ้าไม่เลือกไฟล์รูป ระบบจะสร้างตอนตัวอย่าง 4 หน้าให้ทดลองเปิดอ่านได้ทันที
              </p>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/25 transition hover:bg-[#e03e3e] disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudUpload className="h-4 w-4" />
                )}
                <span>บันทึกตอน & เปิดอ่านเลย</span>
              </button>
            </div>
          </form>
        ) : (
          /* Google Drive Sync Tab */
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-white">
                    <FolderTree className="h-4 w-4 text-emerald-400" />
                    โครงสร้างโฟลเดอร์ใน Google Drive (5 TB)
                  </h2>
                  <p className="mt-1 text-xs text-[#98a2b3]">
                    Root Folder ID:{" "}
                    <span className="font-mono text-[#d0d5dd]">
                      {rootFolderId}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleScanDrive()}
                  disabled={scanning}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/20 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/30 disabled:opacity-60"
                >
                  {scanning ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FolderSync className="h-4 w-4" />
                  )}
                  {isLiveMode ? "สแกนและ Sync จาก Drive จริง" : "สแกนหาตอนใหม่ (Demo)"}
                </button>
              </div>

              {syncNotice && (
                <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                  {syncNotice}
                </div>
              )}
              {errorMsg && (
                <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              <pre className="mt-5 overflow-x-auto rounded-xl border border-[#23293a] bg-[#0b0d12] p-4 font-mono text-xs leading-relaxed text-[#d0d5dd]">
{`/MangaLibrary/
  ├── kuro_no_tsuki/
  │     ├── cover.webp
  │     ├── ch_0010/  (001.webp, 002.webp, ...)
  │     ├── ch_0011/
  │     └── ch_0012/  ← ล่าสุดในคลัง
  └── midnight_ramen_club/
        ├── cover.webp
        └── ch_0008/`}
              </pre>
            </section>

            {syncResult.length > 0 && (
              <section className="rounded-2xl border border-emerald-500/30 bg-[#12151e] p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  พบตอนใหม่ที่ยังไม่ได้นำเข้า ({syncResult.length})
                </h3>
                <div className="space-y-2.5">
                  {syncResult.map((item) => (
                    <div
                      key={`${item.seriesId}-${item.folder}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#23293a] bg-[#0b0d12] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {item.seriesTitle}
                        </p>
                        <p className="font-mono text-xs text-[#98a2b3]">
                          /{item.folder}/ • {item.pages} ไฟล์รูป
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/series/${item.seriesId}`}
                          className="rounded-lg border border-[#23293a] px-3 py-1.5 text-xs text-[#d0d5dd] hover:bg-[#181c28]"
                        >
                          ดูเรื่อง
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleImportSynced(item)}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#06120c] hover:bg-emerald-400"
                        >
                          นำเข้า
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function UploadPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b0d12] p-8 text-center text-sm text-[#98a2b3]">
          กำลังโหลดหน้าอัปโหลด...
        </div>
      }
    >
      <UploadWorkspaceContent />
    </Suspense>
  );
}
