import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

/**
 * Public read-only catalog endpoint so friends can browse & read published
 * chapters without logging in. Draft chapters and private notes are excluded.
 */
export async function GET() {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { configured: false, series: [], chapters: [] },
      { status: 200 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const [seriesRes, chaptersRes] = await Promise.all([
      admin
        .from("series")
        .select(
          "id,slug,title,alt_title,description,tags,status,default_read_mode,cover_drive_id,cover_accent,cover_kanji,cover_badge,created_at,updated_at"
        )
        .order("updated_at", { ascending: false }),
      admin
        .from("chapters")
        .select(
          "id,series_id,chapter_number,title,is_draft,page_count,created_at,updated_at"
        )
        .eq("is_draft", false)
        .order("chapter_number", { ascending: false }),
    ]);

    if (seriesRes.error) {
      return NextResponse.json(
        { error: seriesRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        configured: true,
        series: seriesRes.data ?? [],
        chapters: chaptersRes.data ?? [],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "โหลดคลังไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
