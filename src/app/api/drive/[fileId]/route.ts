import { NextResponse } from "next/server";
import {
  fetchDriveFileStream,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

/**
 * Streams an image from Google Drive 5 TB.
 * - Authenticated owner: can access any Drive file in the library (including drafts).
 * - Public friend / guest: ONLY allowed if the fileId is a series cover or belongs
 *   to a published (non-draft) chapter inside Supabase.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  if (!isGoogleDriveConfigured()) {
    return NextResponse.json(
      { error: "Google Drive API ยังไม่ได้ตั้งค่า" },
      { status: 503 }
    );
  }

  const { fileId } = await context.params;
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
    return NextResponse.json({ error: "Invalid fileId" }, { status: 400 });
  }

  let isOwner = false;
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isOwner = Boolean(user);
  }

  let isPublicAllowed = false;
  if (!isOwner && isSupabaseAdminConfigured()) {
    const admin = createSupabaseAdminClient();
    // Allow series cover images
    const { data: coverMatch } = await admin
      .from("series")
      .select("id")
      .eq("cover_drive_id", fileId)
      .limit(1)
      .maybeSingle();

    if (coverMatch) {
      isPublicAllowed = true;
    } else {
      // Allow pages belonging to published (non-draft) chapters only
      const { data: pageMatch } = await admin
        .from("pages")
        .select("id,chapter_id,chapters!inner(is_draft)")
        .eq("drive_file_id", fileId)
        .eq("chapters.is_draft", false)
        .limit(1)
        .maybeSingle();
      isPublicAllowed = Boolean(pageMatch);
    }
  }

  if (!isOwner && !isPublicAllowed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const upstream = await fetchDriveFileStream(fileId);
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { error: "ไม่พบไฟล์ใน Google Drive" },
      { status: upstream.status === 404 ? 404 : 502 }
    );
  }

  const contentType = upstream.headers.get("content-type") || "image/webp";
  const contentLength = upstream.headers.get("content-length");

  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": isOwner
      ? "private, max-age=31536000, immutable"
      : "public, max-age=86400, s-maxage=604800, immutable",
    "X-Content-Type-Options": "nosniff",
  });
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers,
  });
}
