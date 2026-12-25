#!/usr/bin/env node
/**
 * KuroShelf Bulk CBZ Importer -> Google Drive (5 TB) + Supabase Postgres
 *
 * Features:
 * - Reads .cbz (zip) archives directly in memory (no leftover temp files)
 * - Natural sorts pages inside each .cbz
 * - Resumable & idempotent: skips chapters already imported in Supabase
 * - Parallel page uploads with automatic retry on 429/5xx errors
 * - Supports --dry-run, --start=N, --limit=N, --concurrency=N
 *
 * Usage:
 *   node scripts/import-cbz.mjs --dir "C:\path\to\cbz-folder" --title "ชื่อเรื่องไทย" --alt "English Title" --mode vertical
 */

import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(`ไม่พบไฟล์ .env.local ที่ ${envPath}`);
  }
  const env = { ...process.env };
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !env[key]) env[key] = val;
  }
  return env;
}

function parseArgs(argv) {
  const args = {
    dir: "",
    title: "",
    alt: "",
    slug: "",
    mode: "vertical",
    status: "ongoing",
    tags: "เว็บตูน,แปลไทย",
    dryRun: false,
    start: 0,
    limit: Infinity,
    concurrency: 3,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--dir" && argv[i + 1]) args.dir = argv[++i];
    else if (a === "--title" && argv[i + 1]) args.title = argv[++i];
    else if (a === "--alt" && argv[i + 1]) args.alt = argv[++i];
    else if (a === "--slug" && argv[i + 1]) args.slug = argv[++i];
    else if (a === "--mode" && argv[i + 1]) args.mode = argv[++i];
    else if (a === "--status" && argv[i + 1]) args.status = argv[++i];
    else if (a === "--tags" && argv[i + 1]) args.tags = argv[++i];
    else if (a.startsWith("--start=")) args.start = Number(a.split("=")[1]) || 0;
    else if (a.startsWith("--limit=")) args.limit = Number(a.split("=")[1]) || Infinity;
    else if (a.startsWith("--concurrency="))
      args.concurrency = Math.max(1, Math.min(8, Number(a.split("=")[1]) || 3));
  }
  return args;
}

function slugify(str) {
  return (
    str
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9ก-๙]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48) || "series"
  );
}

function padChapterFolder(num) {
  const intPart = Math.floor(num).toString().padStart(4, "0");
  const dec = num % 1 !== 0 ? `_${String(num).split(".")[1]}` : "";
  return `ch_${intPart}${dec}`;
}

function parseChapterNumber(fileName) {
  // Prefer "ตอนที่ X" if present, otherwise leading number like "001 - ..."
  const thMatch = fileName.match(/ตอนที่\s*(\d+(?:\.\d+)?)/i);
  if (thMatch) return Number(thMatch[1]);
  const leadMatch = fileName.match(/^\s*(\d+(?:\.\d+)?)/);
  if (leadMatch) return Number(leadMatch[1]);
  const anyMatch = fileName.match(/(\d+(?:\.\d+)?)/);
  return anyMatch ? Number(anyMatch[1]) : 0;
}

function mimeFromExt(name) {
  const ext = path.extname(name).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(url, init, retries = 4) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status === 429 || res.status >= 500) {
        const wait = Math.min(15000, 1000 * Math.pow(2, attempt));
        await sleep(wait);
        lastErr = new Error(`HTTP ${res.status}`);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      const wait = Math.min(15000, 1000 * Math.pow(2, attempt));
      await sleep(wait);
    }
  }
  throw lastErr;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error(
      'การใช้งาน: node scripts/import-cbz.mjs --dir "C:\\path\\to\\folder" --title "ชื่อเรื่อง" [--alt "Alt Title"] [--dry-run] [--limit=5]'
    );
    process.exit(1);
  }
  if (!fs.existsSync(args.dir)) {
    throw new Error(`ไม่พบโฟลเดอร์: ${args.dir}`);
  }

  const env = loadEnvLocal();
  const folderName = path.basename(args.dir);
  const title = args.title || folderName;
  const slug = args.slug || slugify(args.alt || title);

  const cbzFiles = fs
    .readdirSync(args.dir)
    .filter((f) => /\.(cbz|zip)$/i.test(f))
    .map((fileName) => {
      const fullPath = path.join(args.dir, fileName);
      return {
        fileName,
        fullPath,
        chapterNumber: parseChapterNumber(fileName),
        size: fs.statSync(fullPath).size,
      };
    })
    .filter((item) => item.chapterNumber >= args.start)
    .sort((a, b) => a.chapterNumber - b.chapterNumber);

  const selected = cbzFiles.slice(0, args.limit);
  const totalBytes = selected.reduce((s, x) => s + x.size, 0);

  console.log(`เรื่อง: ${title} (slug: ${slug})`);
  console.log(`พบไฟล์ CBZ/ZIP: ${cbzFiles.length} ไฟล์ | เลือกนำเข้า: ${selected.length} ตอน (${formatBytes(totalBytes)})`);
  console.log(`โหมด: ${args.dryRun ? "DRY RUN (ไม่อัปโหลดจริง)" : `LIVE UPLOAD (concurrency=${args.concurrency})`}`);

  if (args.dryRun) {
    for (const item of selected.slice(0, 10)) {
      const zip = new AdmZip(item.fullPath);
      const imgs = zip
        .getEntries()
        .filter((e) => !e.isDirectory && /\.(jpe?g|png|webp|gif)$/i.test(e.entryName));
      console.log(
        `  - ch_${padChapterFolder(item.chapterNumber).slice(3)} | ${imgs.length} หน้า | ${formatBytes(item.size)} | ${item.fileName}`
      );
    }
    if (selected.length > 10) {
      console.log(`  ... และอีก ${selected.length - 10} ตอน`);
    }
    return;
  }

  for (const key of [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "GOOGLE_DRIVE_ROOT_FOLDER_ID",
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) {
    if (!env[key]) throw new Error(`ขาดค่า ${key} ใน .env.local`);
  }

  let cachedToken = { token: "", expiresAt: 0 };
  async function getToken() {
    if (cachedToken.token && Date.now() < cachedToken.expiresAt) {
      return cachedToken.token;
    }
    const r = await fetchWithRetry("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: env.GOOGLE_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
    });
    const d = await r.json();
    if (!r.ok || !d.access_token) {
      throw new Error(`ขอ Google Access Token ไม่สำเร็จ (${r.status})`);
    }
    cachedToken = {
      token: d.access_token,
      expiresAt: Date.now() + Math.max(60, (d.expires_in ?? 3600) - 300) * 1000,
    };
    return cachedToken.token;
  }

  async function sb(p, opts = {}) {
    const r = await fetchWithRetry(env.NEXT_PUBLIC_SUPABASE_URL + p, {
      ...opts,
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation,resolution=merge-duplicates",
        ...(opts.headers || {}),
      },
    });
    const txt = await r.text();
    if (!r.ok) throw new Error(`Supabase ${p} ${r.status}: ${txt}`);
    return txt ? JSON.parse(txt) : null;
  }

  async function ensureFolder(parentId, name) {
    const token = await getToken();
    const safeName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const q = `'${parentId}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '${safeName}'`;
    const lr = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const ld = await lr.json();
    if (ld.files?.length > 0) return ld.files[0];

    const cr = await fetchWithRetry("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        mimeType: "application/vnd.google-apps.folder",
        parents: [parentId],
      }),
    });
    const cd = await cr.json();
    if (!cr.ok) throw new Error(`สร้างโฟลเดอร์ ${name} ไม่สำเร็จ: ${JSON.stringify(cd)}`);
    return cd;
  }

  async function listFolderImages(folderId) {
    const token = await getToken();
    const q = `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`;
    const lr = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=200&fields=files(id,name,size,mimeType,imageMediaMetadata)`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const ld = await lr.json();
    return new Map((ld.files || []).map((f) => [f.name, f]));
  }

  async function uploadBuffer(folderId, fileName, buf, mimeType, existingMap) {
    const existing = existingMap.get(fileName);
    if (existing) return existing;

    const token = await getToken();
    const initRes = await fetchWithRetry(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": mimeType,
          "X-Upload-Content-Length": String(buf.length),
        },
        body: JSON.stringify({ name: fileName, parents: [folderId], mimeType }),
      }
    );
    const loc = initRes.headers.get("location");
    if (!loc) throw new Error(`ไม่ได้ Location URL สำหรับ ${fileName}`);

    const putRes = await fetchWithRetry(loc, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: buf,
    });
    if (!putRes.ok) {
      throw new Error(`อัปโหลด ${fileName} ไม่สำเร็จ: ${await putRes.text()}`);
    }
    const meta = await putRes.json();
    return {
      id: meta.id,
      name: fileName,
      size: String(buf.length),
      mimeType,
    };
  }

  // Get owner_id from Supabase Auth
  const usersData = await sb("/auth/v1/admin/users", { headers: { Prefer: "" } });
  const ownerId = usersData?.users?.[0]?.id;
  if (!ownerId) throw new Error("ไม่พบผู้ใช้ใน Supabase Auth (สร้าง user ก่อน)");

  // Ensure series folder in Drive + row in Supabase
  const seriesFolder = await ensureFolder(env.GOOGLE_DRIVE_ROOT_FOLDER_ID, slug);
  const seriesRows = await sb("/rest/v1/series?on_conflict=drive_folder_id", {
    method: "POST",
    body: JSON.stringify([
      {
        owner_id: ownerId,
        slug,
        title,
        alt_title: args.alt || "",
        tags: args.tags.split(",").map((t) => t.trim()).filter(Boolean),
        status: args.status,
        default_read_mode: args.mode,
        drive_folder_id: seriesFolder.id,
      },
    ]),
  });
  const seriesId = seriesRows[0].id;
  const hasCover = Boolean(seriesRows[0].cover_drive_id);

  // Load already-imported chapters to skip cleanly (resumable!)
  const existingChapters = await sb(
    `/rest/v1/chapters?series_id=eq.${seriesId}&select=chapter_number,page_count`,
    { headers: { Prefer: "" } }
  );
  const doneMap = new Map(
    (existingChapters || []).map((c) => [Number(c.chapter_number), Number(c.page_count)])
  );

  let skipped = 0;
  let imported = 0;
  const startTime = Date.now();

  for (let i = 0; i < selected.length; i++) {
    const item = selected[i];
    const chNum = item.chapterNumber;
    const chFolderName = padChapterFolder(chNum);

    const zip = new AdmZip(item.fullPath);
    const entries = zip
      .getEntries()
      .filter((e) => !e.isDirectory && /\.(jpe?g|png|webp|gif)$/i.test(e.entryName))
      .sort((a, b) =>
        a.entryName.localeCompare(b.entryName, undefined, { numeric: true })
      );

    if (doneMap.get(chNum) === entries.length && entries.length > 0) {
      skipped++;
      continue;
    }

    const chStart = Date.now();
    const chFolder = await ensureFolder(seriesFolder.id, chFolderName);
    const existingMap = await listFolderImages(chFolder.id);

    // Parallel upload with bounded concurrency
    const results = new Array(entries.length);
    let cursor = 0;
    const workers = Array.from(
      { length: Math.min(args.concurrency, entries.length) },
      async () => {
        while (cursor < entries.length) {
          const idx = cursor++;
          const entry = entries[idx];
          const buf = entry.getData();
          const ext = path.extname(entry.entryName).toLowerCase() || ".jpg";
          const outName = `${String(idx + 1).padStart(3, "0")}${ext}`;
          const mime = mimeFromExt(outName);
          results[idx] = await uploadBuffer(chFolder.id, outName, buf, mime, existingMap);
        }
      }
    );
    await Promise.all(workers);

    const chRows = await sb("/rest/v1/chapters?on_conflict=drive_folder_id", {
      method: "POST",
      body: JSON.stringify([
        {
          owner_id: ownerId,
          series_id: seriesId,
          chapter_number: chNum,
          title: `ตอนที่ ${chNum}`,
          drive_folder_id: chFolder.id,
          is_draft: false,
          is_read: false,
          page_count: results.length,
        },
      ]),
    });
    const chapterId = chRows[0].id;

    if (results.length > 0) {
      await sb("/rest/v1/pages?on_conflict=drive_file_id", {
        method: "POST",
        body: JSON.stringify(
          results.map((u, idx) => ({
            owner_id: ownerId,
            chapter_id: chapterId,
            page_order: idx + 1,
            file_name: u.name,
            drive_file_id: u.id,
            mime_type: u.mimeType || mimeFromExt(u.name),
            file_size_bytes: u.size ? Number(u.size) : null,
          }))
        ),
      });

      if (!hasCover && i === 0) {
        await sb(`/rest/v1/series?id=eq.${seriesId}`, {
          method: "PATCH",
          body: JSON.stringify({ cover_drive_id: results[0].id }),
        });
      }
    }

    imported++;
    const elapsedSec = (Date.now() - chStart) / 1000;
    const totalElapsed = (Date.now() - startTime) / 1000;
    const remaining = selected.length - (i + 1);
    const etaMin =
      imported > 0 ? ((totalElapsed / imported) * remaining) / 60 : 0;
    console.log(
      `[${i + 1}/${selected.length}] ${chFolderName} — ${results.length} หน้า (${elapsedSec.toFixed(1)}s) | ข้าม ${skipped} | ETA ~${etaMin.toFixed(1)} นาที`
    );
  }

  console.log(
    `เสร็จสิ้น! นำเข้าใหม่ ${imported} ตอน • ข้ามตอนที่มีอยู่แล้ว ${skipped} ตอน`
  );
}

main().catch((err) => {
  console.error("ERROR:", err.message || err);
  process.exit(1);
});
