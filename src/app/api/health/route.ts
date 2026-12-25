import { NextResponse } from "next/server";
import {
  getDriveStorageInfo,
  isGoogleDriveConfigured,
} from "@/lib/google-drive";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  const supabaseConfigured = isSupabaseServerConfigured();
  const driveConfigured = isGoogleDriveConfigured();

  let userEmail: string | null = null;
  let dbReady = false;

  if (supabaseConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userEmail = user?.email ?? null;

      if (user) {
        const { error } = await supabase
          .from("series")
          .select("id", { head: true, count: "exact" });
        dbReady = !error;
      }
    } catch {
      dbReady = false;
    }
  }

  let driveInfo: {
    ok: boolean;
    email?: string;
    usedBytes?: number;
    limitBytes?: number;
    rootFolderName?: string;
    error?: string;
  } = { ok: false };

  if (driveConfigured) {
    try {
      const info = await getDriveStorageInfo();
      driveInfo = userEmail
        ? { ok: true, ...info }
        : { ok: true, rootFolderName: info.rootFolderName };
    } catch (err) {
      driveInfo = {
        ok: false,
        error: userEmail
          ? err instanceof Error
            ? err.message
            : "เชื่อมต่อ Drive ไม่สำเร็จ"
          : "เชื่อมต่อ Drive ไม่สำเร็จ",
      };
    }
  }

  return NextResponse.json({
    supabase: {
      configured: supabaseConfigured,
      authenticated: Boolean(userEmail),
      userEmail,
      dbReady,
    },
    drive: {
      configured: driveConfigured,
      ...driveInfo,
    },
  });
}
