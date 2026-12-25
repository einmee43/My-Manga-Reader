"use client";

import { useState } from "react";
import type { MangaPage } from "@/types/manga";

interface MangaPageArtProps {
  page: MangaPage;
  seriesTitle: string;
  chapterNumber: number;
  showRaw: boolean;
}

export function MangaPageArt({
  page,
  seriesTitle,
  chapterNumber,
  showRaw,
}: MangaPageArtProps) {
  const [loaded, setLoaded] = useState(false);

  // Real uploaded image preview (WebP or Google Drive streamed page)
  if (page.previewUrl) {
    return (
      <div className="relative w-full overflow-hidden bg-[#0c0e14]">
        {!loaded && (
          <div className="skeleton flex aspect-[2/3] w-full items-center justify-center text-xs font-mono text-[#667085]">
            กำลังโหลดหน้า {page.pageOrder}...
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={page.previewUrl}
          alt={`${seriesTitle} ตอนที่ ${chapterNumber} หน้า ${page.pageOrder}`}
          loading={page.pageOrder <= 3 ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`block h-auto w-full select-none object-contain transition-opacity duration-200 ${
            loaded ? "opacity-100" : "h-0 opacity-0"
          }`}
          draggable={false}
        />
        {showRaw && (
          <div className="pointer-events-none absolute right-3 top-3 rounded-md border border-amber-400/40 bg-black/80 px-2.5 py-1 text-[11px] font-medium text-amber-300 backdrop-blur">
            RAW (ตัวอย่างไฟล์จริงจะสลับจาก raw_drive_file_id)
          </div>
        )}
      </div>
    );
  }

  const lines = showRaw
    ? page.rawLines ?? ["サンプルページ", "台詞プレビュー"]
    : page.translatedLines ?? ["ตัวอย่างบทสนทนาหน้านี้", "พร้อมสลับดูต้นฉบับ RAW"];

  const layoutVariant = page.pageOrder % 3;

  return (
    <div className="relative mx-auto w-full select-none overflow-hidden bg-[#f5f3ef] text-[#111318] shadow-2xl">
      <svg
        viewBox="0 0 720 1020"
        className="block h-auto w-full"
        role="img"
        aria-label={`${seriesTitle} ตอนที่ ${chapterNumber} หน้า ${page.pageOrder}`}
      >
        <defs>
          <pattern
            id={`tone-${page.id}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.2" fill="#1b1f29" fillOpacity="0.18" />
          </pattern>
          <pattern
            id={`tone-dark-${page.id}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.5" fill="#111318" fillOpacity="0.34" />
          </pattern>
        </defs>

        {/* Paper background */}
        <rect width="720" height="1020" fill={showRaw ? "#f1ece2" : "#f7f5f0"} />

        {/* Subtle page header meta */}
        <text
          x="36"
          y="28"
          fill="#6b7280"
          fontSize="13"
          fontFamily="monospace"
          letterSpacing="1"
        >
          {showRaw ? "RAW • ORIGINAL" : "TH • TRANSLATED"} — {page.fileName}
        </text>
        <text
          x="684"
          y="28"
          fill="#6b7280"
          fontSize="13"
          fontFamily="monospace"
          textAnchor="end"
        >
          CH.{chapterNumber} / P.{String(page.pageOrder).padStart(2, "0")}
        </text>

        {layoutVariant === 1 && (
          <>
            {/* Top wide cinematic panel */}
            <g transform="translate(36, 48)">
              <rect width="648" height="310" fill="#191c26" stroke="#111318" strokeWidth="4" />
              <circle cx="520" cy="110" r="68" fill="#f5f3ef" fillOpacity="0.92" />
              <path d="M 0 265 L 140 170 L 260 220 L 420 140 L 648 255 L 648 310 L 0 310 Z" fill="#0d0f15" />
              <path d="M 190 250 L 210 180 L 228 250 Z" fill="#2d3345" />
              <line x1="0" y1="70" x2="648" y2="70" stroke="#f5f3ef" strokeOpacity="0.14" strokeWidth="2" />
              {/* Speech bubble 1 */}
              <ellipse cx="180" cy="110" rx="145" ry="62" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <polygon points="240,165 278,200 268,158" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <polygon points="242,162 267,156 266,164" fill="#ffffff" />
              <text x="180" y="106" textAnchor="middle" fill="#111318" fontSize={showRaw ? "19" : "20"} fontWeight="700">
                {lines[0]}
              </text>
              <text x="180" y="132" textAnchor="middle" fill="#4b5563" fontSize="13">
                {showRaw ? "(原稿プレビュー)" : `หน้า ${page.pageOrder} • ภาพจำลอง`}
              </text>
            </g>

            {/* Middle split panels */}
            <g transform="translate(36, 382)">
              <rect width="312" height="290" fill={`url(#tone-${page.id})`} stroke="#111318" strokeWidth="4" />
              <path d="M 85 290 C 90 190, 120 145, 165 145 C 210 145, 238 190, 245 290 Z" fill="#111318" />
              <circle cx="165" cy="112" r="44" fill="#f5f3ef" stroke="#111318" strokeWidth="4" />
              <rect x="130" y="96" width="70" height="12" rx="4" fill="#111318" />
            </g>
            <g transform="translate(372, 382)">
              <rect width="312" height="290" fill="#e6e1d6" stroke="#111318" strokeWidth="4" />
              {Array.from({ length: 14 }).map((_, i) => (
                <line
                  key={i}
                  x1={i * 26 - 40}
                  y1="0"
                  x2={i * 26 + 90}
                  y2="290"
                  stroke="#111318"
                  strokeOpacity="0.16"
                  strokeWidth="3"
                />
              ))}
              <text x="156" y="155" textAnchor="middle" fill="#111318" fontSize="54" fontWeight="900" fillOpacity="0.82">
                {showRaw ? "ザッ" : "ฟึ่บ!"}
              </text>
            </g>

            {/* Bottom action panel */}
            <g transform="translate(36, 696)">
              <rect width="648" height="276" fill={`url(#tone-dark-${page.id})`} stroke="#111318" strokeWidth="4" />
              <rect x="28" y="34" width="380" height="106" rx="52" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <text x="218" y="94" textAnchor="middle" fill="#111318" fontSize={showRaw ? "18" : "20"} fontWeight="700">
                {lines[1] ?? lines[0]}
              </text>
              <path d="M 480 276 L 540 80 L 580 120 L 620 276 Z" fill="#111318" />
              <text x="615" y="250" textAnchor="end" fill="#ffffff" fontSize="14" fontFamily="monospace">
                DEMO • {page.width}×{page.height}
              </text>
            </g>
          </>
        )}

        {layoutVariant === 2 && (
          <>
            {/* Diagonal impact top */}
            <g transform="translate(36, 48)">
              <rect width="648" height="420" fill="#ffffff" stroke="#111318" strokeWidth="4" />
              <rect width="648" height="420" fill={`url(#tone-${page.id})`} />
              {/* Speed lines toward center */}
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = (i * 15 * Math.PI) / 180;
                return (
                  <line
                    key={i}
                    x1={324 + Math.cos(angle) * 110}
                    y1={210 + Math.sin(angle) * 110}
                    x2={324 + Math.cos(angle) * 420}
                    y2={210 + Math.sin(angle) * 420}
                    stroke="#111318"
                    strokeWidth={i % 3 === 0 ? "3.5" : "1.5"}
                    strokeOpacity="0.45"
                  />
                );
              })}
              <rect x="44" y="42" width="320" height="100" rx="48" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <text x="204" y="99" textAnchor="middle" fill="#111318" fontSize={showRaw ? "18" : "20"} fontWeight="700">
                {lines[0]}
              </text>
              <text x="324" y="250" textAnchor="middle" fill="#111318" fontSize="68" fontWeight="900">
                {showRaw ? "ドン!" : "ตึง!"}
              </text>
            </g>

            {/* Bottom 2 columns */}
            <g transform="translate(36, 492)">
              <rect width="260" height="480" fill="#161923" stroke="#111318" strokeWidth="4" />
              <circle cx="130" cy="180" r="78" fill="#f5f3ef" fillOpacity="0.12" />
              <rect x="28" y="340" width="204" height="84" rx="10" fill="#ffffff" fillOpacity="0.95" />
              <text x="130" y="388" textAnchor="middle" fill="#111318" fontSize="14" fontWeight="600">
                {showRaw ? "次のコマへ" : "ต่อช่องถัดไป"}
              </text>
            </g>
            <g transform="translate(320, 492)">
              <rect width="364" height="480" fill="#f5f3ef" stroke="#111318" strokeWidth="4" />
              <rect x="0" y="0" width="364" height="480" fill={`url(#tone-dark-${page.id})`} fillOpacity="0.25" />
              <ellipse cx="182" cy="175" rx="150" ry="74" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <text x="182" y="182" textAnchor="middle" fill="#111318" fontSize={showRaw ? "17" : "19"} fontWeight="700">
                {lines[1] ?? lines[0]}
              </text>
              <text x="182" y="420" textAnchor="middle" fill="#4b5563" fontSize="14" fontFamily="monospace">
                DRIVE ID: {page.driveFileId.slice(0, 18)}
              </text>
            </g>
          </>
        )}

        {layoutVariant === 0 && (
          <>
            {/* Three horizontal story strips */}
            <g transform="translate(36, 48)">
              <rect width="648" height="286" fill="#ebe7de" stroke="#111318" strokeWidth="4" />
              <rect x="0" y="210" width="648" height="76" fill="#111318" fillOpacity="0.88" />
              <rect x="36" y="46" width="390" height="106" rx="12" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <text x="231" y="106" textAnchor="middle" fill="#111318" fontSize={showRaw ? "18" : "20"} fontWeight="700">
                {lines[0]}
              </text>
            </g>
            <g transform="translate(36, 358)">
              <rect width="648" height="292" fill={`url(#tone-${page.id})`} stroke="#111318" strokeWidth="4" />
              <circle cx="210" cy="146" r="88" fill="#111318" fillOpacity="0.86" />
              <circle cx="445" cy="146" r="64" fill="#ffffff" stroke="#111318" strokeWidth="4" />
              <text x="445" y="154" textAnchor="middle" fill="#111318" fontSize="28" fontWeight="900">
                {showRaw ? "…" : "...!"}
              </text>
            </g>
            <g transform="translate(36, 674)">
              <rect width="648" height="298" fill="#151822" stroke="#111318" strokeWidth="4" />
              <ellipse cx="420" cy="135" rx="185" ry="74" fill="#ffffff" stroke="#111318" strokeWidth="3.5" />
              <text x="420" y="142" textAnchor="middle" fill="#111318" fontSize={showRaw ? "17" : "19"} fontWeight="700">
                {lines[1] ?? lines[0]}
              </text>
              <text x="34" y="268" fill="#9ca3af" fontSize="13" fontFamily="monospace">
                KuroShelf Mock Reader • {showRaw ? "RAW" : "Translated TH"}
              </text>
            </g>
          </>
        )}
      </svg>
    </div>
  );
}
