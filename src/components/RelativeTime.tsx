"use client";

import { useEffect, useState } from "react";
import { formatAbsoluteDate, formatRelativeDate } from "@/lib/format";

export function RelativeTime({ iso }: { iso: string }) {
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  useEffect(() => {
    const id = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(id);
  }, []);

  return <>{nowMs === undefined ? formatAbsoluteDate(iso) : formatRelativeDate(iso, nowMs)}</>;
}
