"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useMangaStore } from "@/lib/store";
import type { ReadMode, Series, SeriesStatus } from "@/types/manga";

interface AddSeriesModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (series: Series) => void;
}

export function AddSeriesModal({
  open,
  onClose,
  onCreated,
}: AddSeriesModalProps) {
  const { addSeries } = useMangaStore();
  const [title, setTitle] = useState("");
  const [altTitle, setAltTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("แอ็กชัน, แปลเอง");
  const [status, setStatus] = useState<SeriesStatus>("ongoing");
  const [readMode, setReadMode] = useState<ReadMode>("paged_rtl");
  const [driveFolderId, setDriveFolderId] = useState("");

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const created = addSeries({
      title,
      altTitle,
      description,
      tags,
      status,
      defaultReadMode: readMode,
      driveFolderId,
    });
    setTitle("");
    setAltTitle("");
    setDescription("");
    setTagsText("แอ็กชัน, แปลเอง");
    setDriveFolderId("");
    onCreated?.(created);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-series-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#2a3246] bg-[#12151e] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 id="add-series-title" className="text-lg font-bold text-white">
              เพิ่มเรื่องใหม่เข้าคลัง
            </h2>
            <p className="text-xs text-[#98a2b3]">
              บันทึกข้อมูลเรื่องไว้เตรียมผูกโฟลเดอร์ Google Drive
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#98a2b3] transition hover:bg-[#181c28] hover:text-white"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              ชื่อเรื่อง (ไทย) *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น นักดาบพเนจรแห่งฤดูหนาว"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              ชื่อต้นฉบับ (ญี่ปุ่น / เกาหลี / อังกฤษ)
            </label>
            <input
              value={altTitle}
              onChange={(e) => setAltTitle(e.target.value)}
              placeholder="เช่น 冬の剣士"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
                สถานะการแปล
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SeriesStatus)}
                className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
              >
                <option value="ongoing">กำลังแปล</option>
                <option value="completed">จบแล้ว</option>
                <option value="hiatus">ดองไว้</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
                โหมดอ่านเริ่มต้น
              </label>
              <select
                value={readMode}
                onChange={(e) => setReadMode(e.target.value as ReadMode)}
                className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white focus:border-[#f05252] focus:outline-none"
              >
                <option value="paged_rtl">เปิดหน้า ขวา → ซ้าย (มังงะ)</option>
                <option value="vertical">เลื่อนแนวตั้ง (เว็บตูน)</option>
                <option value="paged_ltr">เปิดหน้า ซ้าย → ขวา</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              แท็ก (คั่นด้วยลูกน้ำ)
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="แอ็กชัน, แฟนตาซี, ลึกลับ"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              Google Drive Folder ID (เว้นว่างไว้ได้)
            </label>
            <input
              value={driveFolderId}
              onChange={(e) => setDriveFolderId(e.target.value)}
              placeholder="เช่น 1AbCdEfGhIjKlMnOpQrStUvWxYz"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              เรื่องย่อ / โน้ตการแปล
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="จดเรื่องย่อหรือโทนภาษาที่ใช้แปลเรื่องนี้..."
              className="w-full resize-none rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#23293a] px-4 py-2 text-sm font-medium text-[#d0d5dd] transition hover:bg-[#181c28]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#f05252] px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/20 transition hover:bg-[#e03e3e]"
            >
              บันทึกเรื่อง
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
