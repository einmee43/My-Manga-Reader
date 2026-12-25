import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

/**
 * Public read-only pages list for a published (non-draft) chapter.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ chapterId: string }> }
) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ pages: [] }, { status: 503 });
  }

  const { chapterId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(chapterId)) {
    return NextResponse.json({ error: "Invalid chapterId" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: chapter } = await admin
    .from("chapters")
    .select("id,is_draft")
    .eq("id", chapterId)
    .maybeSingle();

  if (!chapter || chapter.is_draft) {
    return NextResponse.json({ error: "ไม่พบตอนนี้" }, { status: 404 });
  }

  const { data: pages, error } = await admin
    .from("pages")
    .select(
      "id,chapter_id,page_order,file_name,drive_file_id,mime_type,width,height,file_size_bytes,updated_at"
    )
    .eq("chapter_id", chapterId)
    .order("page_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { pages: pages ?? [] },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
