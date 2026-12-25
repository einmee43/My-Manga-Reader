import { NextResponse } from "next/server";
import {
  fetchDriveFileStream,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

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

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const { fileId } = await context.params;
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
    return NextResponse.json({ error: "Invalid fileId" }, { status: 400 });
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
    "Cache-Control": "private, max-age=31536000, immutable",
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
