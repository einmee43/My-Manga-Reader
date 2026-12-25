import { NextResponse } from "next/server";
import {
  getRootFolderId,
  isGoogleDriveConfigured,
  listDriveChildren,
  parseChapterNumberFromName,
} from "@/lib/google-drive";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { naturalCompare, slugifyDriveFolder } from "@/lib/format";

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

  const body = (await req.json().catch(() => ({}))) as {
    seriesId?: string;
    driveFolderId?: string;
  };

  try {
    const rootId = getRootFolderId();
    const targetFolders = body.driveFolderId
      ? [{ id: body.driveFolderId, name: body.seriesId || "series" }]
      : await listDriveChildren(rootId, { foldersOnly: true });

    let syncedSeries = 0;
    let syncedChapters = 0;
    let syncedPages = 0;

    for (const folder of targetFolders) {
      // Find or create series row
      const { data: existingSeries } = await supabase
        .from("series")
        .select("id")
        .eq("drive_folder_id", folder.id)
        .maybeSingle();

      let seriesDbId = existingSeries?.id as string | undefined;

      // Check for cover.* image inside the series folder
      const rootImages = await listDriveChildren(folder.id, {
        imagesOnly: true,
      });
      const coverFile = rootImages.find((f) =>
        /^cover\./i.test(f.name)
      );

      if (!seriesDbId) {
        const { data: inserted, error } = await supabase
          .from("series")
          .insert({
            owner_id: user.id,
            slug: slugifyDriveFolder(folder.name),
            title: folder.name.replace(/[_-]+/g, " ").trim(),
            drive_folder_id: folder.id,
            cover_drive_id: coverFile?.id ?? null,
          })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        seriesDbId = inserted.id as string;
        syncedSeries += 1;
      } else if (coverFile) {
        await supabase
          .from("series")
          .update({ cover_drive_id: coverFile.id })
          .eq("id", seriesDbId);
      }

      // Scan chapter subfolders
      const chapterFolders = (
        await listDriveChildren(folder.id, { foldersOnly: true })
      ).sort((a, b) => naturalCompare(a.name, b.name));

      for (const chFolder of chapterFolders) {
        const chapterNumber = parseChapterNumberFromName(chFolder.name);
        if (chapterNumber <= 0 && !/0/.test(chFolder.name)) continue;

        const images = (
          await listDriveChildren(chFolder.id, { imagesOnly: true })
        ).sort((a, b) => naturalCompare(a.name, b.name));

        const { data: existingCh } = await supabase
          .from("chapters")
          .select("id")
          .eq("drive_folder_id", chFolder.id)
          .maybeSingle();

        let chapterDbId = existingCh?.id as string | undefined;

        if (!chapterDbId) {
          const { data: insertedCh, error: chErr } = await supabase
            .from("chapters")
            .insert({
              owner_id: user.id,
              series_id: seriesDbId,
              chapter_number: chapterNumber,
              title: "",
              drive_folder_id: chFolder.id,
              page_count: images.length,
            })
            .select("id")
            .single();
          if (chErr) throw new Error(chErr.message);
          chapterDbId = insertedCh.id as string;
          syncedChapters += 1;
        } else {
          await supabase
            .from("chapters")
            .update({ page_count: images.length })
            .eq("id", chapterDbId);
        }

        // Upsert pages by drive_file_id
        if (images.length > 0) {
          const rows = images.map((img, idx) => ({
            owner_id: user.id,
            chapter_id: chapterDbId,
            page_order: idx + 1,
            file_name: img.name,
            drive_file_id: img.id,
            mime_type: img.mimeType || "image/webp",
            width: img.imageMediaMetadata?.width ?? null,
            height: img.imageMediaMetadata?.height ?? null,
            file_size_bytes: img.size ? Number(img.size) : null,
          }));
          const { error: pageErr } = await supabase
            .from("pages")
            .upsert(rows, { onConflict: "drive_file_id" });
          if (pageErr) throw new Error(pageErr.message);
          syncedPages += rows.length;
        }
      }
    }

    return NextResponse.json({
      ok: true,
      syncedSeries,
      syncedChapters,
      syncedPages,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Sync จาก Google Drive ไม่สำเร็จ",
      },
      { status: 500 }
    );
  }
}
