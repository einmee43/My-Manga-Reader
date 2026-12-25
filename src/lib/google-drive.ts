const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN &&
      process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID
  );
}

export function getRootFolderId(): string {
  const id = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  if (!id) {
    throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_DRIVE_ROOT_FOLDER_ID");
  }
  return id.trim();
}

export async function getGoogleAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.accessToken;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID / CLIENT_SECRET / REFRESH_TOKEN"
    );
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ไม่สามารถขอ Google Access Token ได้ (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in?: number;
  };

  const ttlMs = Math.max(60, (data.expires_in ?? 3600) - 300) * 1000;
  cachedToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + ttlMs,
  };
  return data.access_token;
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function listDriveChildren(
  folderId: string,
  options?: { foldersOnly?: boolean; imagesOnly?: boolean }
): Promise<DriveFileItem[]> {
  const token = await getGoogleAccessToken();
  const clauses = [
    `'${escapeDriveQuery(folderId)}' in parents`,
    "trashed = false",
  ];
  if (options?.foldersOnly) {
    clauses.push(`mimeType = '${FOLDER_MIME}'`);
  } else if (options?.imagesOnly) {
    clauses.push("mimeType contains 'image/'");
  }

  const items: DriveFileItem[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: clauses.join(" and "),
      fields:
        "nextPageToken,files(id,name,mimeType,size,modifiedTime,imageMediaMetadata(width,height))",
      pageSize: "200",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(`${DRIVE_API}/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(
        `อ่านไฟล์จาก Google Drive ไม่สำเร็จ (${res.status}): ${await res.text()}`
      );
    }

    const data = (await res.json()) as {
      files?: DriveFileItem[];
      nextPageToken?: string;
    };
    if (data.files) items.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);

  return items;
}

export async function ensureDriveFolder(
  parentId: string,
  name: string
): Promise<DriveFileItem> {
  const token = await getGoogleAccessToken();
  const existing = await listDriveChildren(parentId, { foldersOnly: true });
  const match = existing.find(
    (f) => f.name.toLowerCase() === name.trim().toLowerCase()
  );
  if (match) return match;

  const res = await fetch(`${DRIVE_API}/files?supportsAllDrives=true`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: name.trim(),
      mimeType: FOLDER_MIME,
      parents: [parentId],
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(
      `สร้างโฟลเดอร์ใน Google Drive ไม่สำเร็จ (${res.status}): ${await res.text()}`
    );
  }

  return (await res.json()) as DriveFileItem;
}

export async function createResumableUploadUrl(params: {
  folderId: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
  origin?: string;
}): Promise<string> {
  const token = await getGoogleAccessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": params.mimeType,
  };
  if (params.fileSize && params.fileSize > 0) {
    headers["X-Upload-Content-Length"] = String(params.fileSize);
  }
  if (params.origin) {
    headers["Origin"] = params.origin;
  }

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=resumable&supportsAllDrives=true`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: params.fileName,
        parents: [params.folderId],
        mimeType: params.mimeType,
      }),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(
      `สร้าง Resumable Upload URL ไม่สำเร็จ (${res.status}): ${await res.text()}`
    );
  }

  const uploadUrl = res.headers.get("location");
  if (!uploadUrl) {
    throw new Error("Google Drive ไม่ส่ง Location URL กลับมา");
  }
  return uploadUrl;
}

export async function fetchDriveFileStream(fileId: string): Promise<Response> {
  const token = await getGoogleAccessToken();
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  return res;
}

export async function getDriveStorageInfo(): Promise<{
  email: string;
  usedBytes: number;
  limitBytes: number;
  rootFolderName: string;
}> {
  const token = await getGoogleAccessToken();
  const rootId = getRootFolderId();

  const [aboutRes, folderRes] = await Promise.all([
    fetch(
      `${DRIVE_API}/about?fields=user(emailAddress),storageQuota(limit,usage)`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    ),
    fetch(`${DRIVE_API}/files/${encodeURIComponent(rootId)}?fields=id,name`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
  ]);

  if (!aboutRes.ok || !folderRes.ok) {
    throw new Error("ดึงข้อมูลพื้นที่ Google Drive ไม่สำเร็จ");
  }

  const about = (await aboutRes.json()) as {
    user?: { emailAddress?: string };
    storageQuota?: { limit?: string; usage?: string };
  };
  const folder = (await folderRes.json()) as { name?: string };

  return {
    email: about.user?.emailAddress ?? "",
    usedBytes: Number(about.storageQuota?.usage ?? 0),
    limitBytes: Number(about.storageQuota?.limit ?? 0),
    rootFolderName: folder.name ?? "MangaLibrary",
  };
}

/**
 * Extracts chapter number from folder names like:
 * ch_0001 -> 1, ch_0010_5 -> 10.5, ch_12.5 -> 12.5, ตอนที่ 3 -> 3
 */
export function parseChapterNumberFromName(folderName: string): number {
  const cleaned = folderName.trim();
  const match = cleaned.match(/(\d+)(?:[._](\d+))?/);
  if (!match) return 0;
  const intPart = parseInt(match[1], 10);
  if (match[2]) {
    return parseFloat(`${intPart}.${match[2]}`);
  }
  return intPart;
}
