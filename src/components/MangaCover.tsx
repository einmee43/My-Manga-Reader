"use client";

import { useState } from "react";
import type { Series } from "@/types/manga";

interface MangaCoverProps {
  series: Pick<Series, "title" | "altTitle" | "coverStyle" | "coverImageUrl">;
  className?: string;
  compact?: boolean;
  /** Hide text overlay when title is rendered cleanly below the cover card. */
  hideOverlayTitle?: boolean;
}

export function MangaCover({
  series,
  className = "",
  compact = false,
  hideOverlayTitle = false,
}: MangaCoverProps) {
  const { primary, secondary, accent, badgeText, jpKanji, pattern } =
    series.coverStyle;
  const [imgFailed, setImgFailed] = useState(false);

  if (series.coverImageUrl && !imgFailed) {
    return (
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#10131c] shadow-lg shadow-black/40 select-none ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={series.coverImageUrl}
          alt={series.title}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          loading="lazy"
        />
        {!hideOverlayTitle ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 pt-12">
            <p
              className={`line-clamp-2 font-bold leading-snug text-white drop-shadow ${
                compact ? "text-xs" : "text-sm"
              }`}
            >
              {series.title}
            </p>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent" />
        )}
        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 shadow-lg shadow-black/40 select-none ${className}`}
      style={{
        background: `linear-gradient(160deg, ${primary} 0%, ${secondary} 75%, #07080c 100%)`,
      }}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        viewBox="0 0 200 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`glow-${pattern}-${accent.slice(1)}`} cx="75%" cy="25%" r="70%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect
          width="200"
          height="300"
          fill={`url(#glow-${pattern}-${accent.slice(1)})`}
        />
        {pattern === "sunburst" && (
          <g stroke={accent} strokeOpacity="0.28" strokeWidth="1.2">
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = (i * 30 * Math.PI) / 180;
              return (
                <line
                  key={i}
                  x1="150"
                  y1="72"
                  x2={150 + Math.cos(angle) * 260}
                  y2={72 + Math.sin(angle) * 260}
                />
              );
            })}
            <circle cx="150" cy="72" r="34" fill={accent} fillOpacity="0.24" stroke={accent} />
          </g>
        )}
        {pattern === "grid" && (
          <g stroke={accent} strokeOpacity="0.2" strokeWidth="0.8">
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={`v-${i}`} x1={i * 25} y1="0" x2={i * 25} y2="300" />
            ))}
            {Array.from({ length: 13 }).map((_, i) => (
              <line key={`h-${i}`} x1="0" y1={i * 25} x2="200" y2={i * 25} />
            ))}
            <circle cx="130" cy="110" r="46" fill="none" stroke={accent} strokeWidth="1.5" strokeOpacity="0.45" />
          </g>
        )}
        {pattern === "waves" && (
          <g fill="none" stroke={accent} strokeOpacity="0.32" strokeWidth="1.4">
            {Array.from({ length: 8 }).map((_, i) => (
              <path
                key={i}
                d={`M -20 ${120 + i * 22} Q 50 ${95 + i * 22}, 110 ${125 + i * 22} T 230 ${115 + i * 22}`}
              />
            ))}
          </g>
        )}
        {pattern === "halftone" && (
          <g fill={accent} fillOpacity="0.24">
            {Array.from({ length: 8 }).map((_, row) =>
              Array.from({ length: 7 }).map((__, col) => (
                <circle
                  key={`${row}-${col}`}
                  cx={col * 30 + (row % 2 === 0 ? 12 : 27)}
                  cy={row * 34 + 18}
                  r={Math.max(1.2, 4.5 - row * 0.4)}
                />
              ))
            )}
          </g>
        )}
        {pattern === "diagonal" && (
          <g stroke={accent} strokeOpacity="0.24" strokeWidth="2">
            {Array.from({ length: 14 }).map((_, i) => (
              <line key={i} x1={i * 28 - 100} y1="300" x2={i * 28 + 120} y2="0" />
            ))}
          </g>
        )}
        {pattern === "stripes" && (
          <g fill={accent} fillOpacity="0.16">
            {Array.from({ length: 6 }).map((_, i) => (
              <rect key={i} x={i * 36} y="0" width="12" height="300" />
            ))}
          </g>
        )}
      </svg>

      <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/45 to-transparent" />

      {!compact && (
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
          <span
            className="rounded-md px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-white/95 backdrop-blur-sm"
            style={{ backgroundColor: `${accent}cc` }}
          >
            {badgeText}
          </span>
        </div>
      )}

      <div
        className={`pointer-events-none absolute right-2.5 font-serif font-bold leading-none text-white/15 ${
          compact ? "top-2 text-2xl" : "top-14 text-5xl"
        }`}
        style={{ writingMode: "vertical-rl" }}
      >
        {jpKanji}
      </div>

      {!hideOverlayTitle && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-3.5 pt-14">
          <div
            className="mb-1.5 h-0.5 w-8 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <p
            className={`line-clamp-2 font-bold leading-snug text-white drop-shadow ${
              compact ? "text-xs" : "text-sm"
            }`}
          >
            {series.title}
          </p>
        </div>
      )}
    </div>
  );
}
