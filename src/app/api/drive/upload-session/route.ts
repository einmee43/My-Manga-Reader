import { NextResponse } from "next/server";
import {
  createResumableUploadUrl,
  ensureDriveFolder,
  getRootFolderId,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { padChapterFolder, slugifyDriveFolder } from "@/lib/format";

interface UploadSessionBody {
  seriesFolderId?: string;
  seriesTitle?: string;
  chapterFolderId?: string;
  chapterNumber?: number;
  fileName: string;
  mimeType: string;
  fileSize?: number;
}

export async function POST(req: Request) {
  if (!isGoogleDriveConfigured() || !isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า Google Drive หรือ Supabase" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as UploadSessionBody;
  if (!body.fileName || !body.mimeType) {
    return NextResponse.json(
      { error: "กรุณาระบุ fileName และ mimeType" },
      { status: 400 }
    );
  }

  try {
    const rootId = getRootFolderId();
    const seriesFolderId =
      body.seriesFolderId?.trim() ||
      (
        await ensureDriveFolder(
          rootId,
          slugifyDriveFolder(body.seriesTitle || "untitled")
        )
      ).id;

    const chapterFolderId =
      body.chapterFolderId?.trim() ||
      (
        await ensureDriveFolder(
          seriesFolderId,
          padChapterFolder(body.chapterNumber ?? 1)
        )
      ).id;

    const origin = req.headers.get("origin") || undefined;
    const uploadUrl = await createResumableUploadUrl({
      folderId: chapterFolderId,
      fileName: body.fileName,
      mimeType: body.mimeType,
      fileSize: body.fileSize,
      origin,
    });

    return NextResponse.json({
      uploadUrl,
      seriesFolderId,
      chapterFolderId,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "สร้าง Resumable Upload Session ไม่สำเร็จ",
      },
      { status: 500 }
    );
  }
}
