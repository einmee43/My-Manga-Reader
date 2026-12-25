"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Cloud,
  Copy,
  Database,
  ExternalLink,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OwnerGate } from "@/components/OwnerGate";
import { useMangaStore } from "@/lib/store";
import { formatBytes } from "@/lib/format";

interface HealthResponse {
  supabase: {
    configured: boolean;
    authenticated: boolean;
    userEmail: string | null;
    dbReady: boolean;
  };
  drive: {
    configured: boolean;
    ok: boolean;
    email?: string;
    usedBytes?: number;
    limitBytes?: number;
    rootFolderName?: string;
    error?: string;
  };
}

const ENV_TEMPLATE = `# Supabase (Auth + Postgres)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...

# Google Drive API (OAuth2 Refresh Token — 5 TB owner account)
GOOGLE_DRIVE_ROOT_FOLDER_ID=your-manga-library-folder-id
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REFRESH_TOKEN=your-refresh-token`;

export default function SettingsPage() {
  const {
    hydrated,
    isLiveMode,
    rootFolderId,
    setRootFolderId,
    readerSettings,
    updateReaderSettings,
    resetDemoData,
  } = useMangaStore();

  const [folderDraft, setFolderDraft] = useState(rootFolderId);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checking, setChecking] = useState(false);

  const loadHealth = async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        setHealth((await res.json()) as HealthResponse);
      }
    } catch {
      // ignore
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadHealth();
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handleCopyEnv = async () => {
    await navigator.clipboard.writeText(ENV_TEMPLATE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    void loadHealth();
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
    return <OwnerGate title="หน้าตั้งค่าระบบเฉพาะเจ้าของคลัง" />;
  }

  return (
    <div className="min-h-screen bg-[#0b0d12]">
      <Navbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              ตั้งค่าระบบ & การเชื่อมต่อ
            </h1>
            <p className="mt-1 text-sm text-[#98a2b3]">
              ตรวจสอบสถานะจริงของ Supabase และ Google Drive 5 TB ได้จากหน้านี้
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a3246] bg-[#12151e] px-3.5 py-2 text-xs font-medium text-[#d0d5dd] hover:bg-[#181c28] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
            เช็กสถานะใหม่
          </button>
        </div>

        {/* Live status cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#23293a] bg-[#12151e] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Database className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">Supabase</p>
                  <p className="text-xs text-[#98a2b3]">Auth + Postgres DB</p>
                </div>
              </div>
              {health?.supabase.configured ? (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    health.supabase.authenticated && health.supabase.dbReady
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-sky-500/30 bg-sky-500/10 text-sky-300"
                  }`}
                >
                  {health.supabase.authenticated
                    ? health.supabase.dbReady
                      ? "เชื่อมต่อครบ"
                      : "ล็อกอินแล้ว (รอ run SQL)"
                    : "ตั้งค่าแล้ว (ยังไม่ล็อกอิน)"}
                </span>
              ) : (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                  รอเชื่อม .env
                </span>
              )}
            </div>

            {health?.supabase.authenticated ? (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#0b0d12] px-3 py-2 text-xs">
                <span className="truncate text-[#d0d5dd]">
                  {health.supabase.userEmail}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex shrink-0 items-center gap-1 text-red-300 hover:text-red-200"
                >
                  <LogOut className="h-3 w-3" />
                  ออก
                </button>
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[#98a2b3]">
                {health?.supabase.configured
                  ? "ไปที่หน้า /login เพื่อเข้าสู่ระบบด้วยบัญชีที่สร้างใน Supabase"
                  : "เก็บรายชื่อเรื่อง ตอน หน้า หน้าที่อ่านค้างไว้ และคลังคำศัพท์"}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#23293a] bg-[#12151e] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  <Cloud className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">
                    Google Drive (5 TB)
                  </p>
                  <p className="text-xs text-[#98a2b3]">OAuth2 Refresh Token</p>
                </div>
              </div>
              {health?.drive.ok ? (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  ออนไลน์
                </span>
              ) : (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                  {health?.drive.configured ? "เชื่อมต่อไม่ได้" : "รอเชื่อม .env"}
                </span>
              )}
            </div>

            {health?.drive.ok ? (
              <div className="mt-3 space-y-1.5 rounded-xl bg-[#0b0d12] px-3 py-2 text-xs text-[#d0d5dd]">
                <p className="truncate">
                  โฟลเดอร์:{" "}
                  <span className="font-semibold text-emerald-300">
                    /{health.drive.rootFolderName}
                  </span>
                </p>
                <p className="text-[#98a2b3]">
                  พื้นที่ใช้ไป {formatBytes(health.drive.usedBytes ?? 0)} /{" "}
                  {formatBytes(health.drive.limitBytes ?? 0)}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[#98a2b3]">
                {health?.drive.error ||
                  "เก็บรูปแบบ Private แล้วเสิร์ฟผ่าน /api/drive/[fileId] พร้อมแคชถาวร"}
              </p>
            )}
          </div>
        </div>

        {/* Google Drive Root Folder */}
        <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-6">
          <h2 className="text-base font-bold text-white">
            Google Drive Root Folder ID (สำหรับหน้าตัวอย่าง)
          </h2>
          <p className="mt-1 text-xs text-[#98a2b3]">
            ใส่ ID ของโฟลเดอร์ <code className="text-white">/MangaLibrary</code>{" "}
            — ของจริงระบบจะอ่านจาก <code className="text-white">.env.local</code>
          </p>
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <input
              value={folderDraft}
              onChange={(e) => setFolderDraft(e.target.value)}
              className="flex-1 rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#f05252] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setRootFolderId(folderDraft);
                setSaved(true);
                setTimeout(() => setSaved(false), 2000);
              }}
              className="rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e03e3e]"
            >
              {saved ? "บันทึกแล้ว!" : "บันทึก ID"}
            </button>
          </div>
        </section>

        {/* .env.local Template */}
        <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                เทมเพลต .env.local (และ Vercel Env Vars)
              </h2>
              <p className="text-xs text-[#98a2b3]">
                ห้ามอัปโหลดไฟล์นี้ขึ้น GitHub เด็ดขาด
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyEnv()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a3246] bg-[#181c28] px-3.5 py-2 text-xs font-medium text-white hover:border-[#3c4661]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  คัดลอกแล้ว
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  คัดลอกทั้งหมด
                </>
              )}
            </button>
          </div>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-[#23293a] bg-[#0b0d12] p-4 font-mono text-xs leading-relaxed text-[#d0d5dd]">
            {ENV_TEMPLATE}
          </pre>
        </section>

        {/* Reader Defaults */}
        <section className="rounded-2xl border border-[#23293a] bg-[#12151e] p-6">
          <h2 className="text-base font-bold text-white">ค่าเริ่มต้นหน้าอ่าน</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-[#98a2b3]">ความกว้างหน้าเริ่มต้น</span>
                <span className="font-mono text-white">
                  {readerSettings.defaultWidth}px
                </span>
              </div>
              <input
                type="range"
                min={420}
                max={1200}
                step={20}
                value={readerSettings.defaultWidth}
                onChange={(e) =>
                  updateReaderSettings({ defaultWidth: Number(e.target.value) })
                }
                className="w-full accent-[#f05252]"
              />
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-[#98a2b3]">
                  จำนวนหน้าที่ Preload ล่วงหน้า
                </span>
                <span className="font-mono text-white">
                  {readerSettings.preloadCount} หน้า
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={readerSettings.preloadCount}
                onChange={(e) =>
                  updateReaderSettings({ preloadCount: Number(e.target.value) })
                }
                className="w-full accent-[#f05252]"
              />
            </div>
          </div>
        </section>

        {/* Google Auth Privacy Link & Reset */}
        <section className="flex flex-col gap-3 rounded-2xl border border-[#23293a] bg-[#12151e] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-white">
                หน้า Privacy Policy สำหรับ Google Auth Platform
              </p>
              <p className="text-xs text-[#98a2b3]">
                พร้อมใช้งานแล้วที่{" "}
                <code className="text-[#d0d5dd]">/privacy</code>
              </p>
            </div>
          </div>
          <Link
            href="/privacy"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#2a3246] bg-[#181c28] px-4 py-2 text-xs font-medium text-white hover:border-[#3c4661]"
          >
            เปิดหน้า /privacy
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#23293a] bg-[#12151e] px-4 py-2 text-xs font-medium text-[#98a2b3] transition hover:border-red-500/40 hover:text-red-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            รีเซ็ตข้อมูลตัวอย่าง (localStorage)
          </button>
        </div>
      </main>
    </div>
  );
}
