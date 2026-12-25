import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — KuroShelf",
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#0b0d12] px-4 py-10 sm:px-6">
      <main className="mx-auto max-w-3xl rounded-3xl border border-[#23293a] bg-[#12151e] p-6 sm:p-10">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#98a2b3] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับหน้าหลัก KuroShelf
        </Link>

        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-white">Privacy Policy</h1>
            <p className="text-xs text-[#98a2b3]">
              นโยบายความเป็นส่วนตัว • Last updated: December 25, 2026
            </p>
          </div>
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#d0d5dd]">
          <section>
            <h2 className="mb-2 text-base font-bold text-white">
              1. Purpose (วัตถุประสงค์ของแอป)
            </h2>
            <p>
              KuroShelf is a private, single-owner web application built for
              organizing and reading personal manga translations stored in the
              owner&apos;s own Google Drive folder. This application is not a
              public service and does not allow public user registration.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-white">
              2. Google Drive Data Usage (การใช้ข้อมูล Google Drive)
            </h2>
            <p>
              When authorized by the account owner, KuroShelf uses Google Drive
              API access strictly to list, upload, and retrieve image files
              within the owner&apos;s designated library folder. We do not sell,
              rent, share, or transfer Google user data to any third party, nor
              do we use it for advertising or tracking.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-white">
              3. Data Storage & Security (การจัดเก็บและความปลอดภัย)
            </h2>
            <p>
              Metadata (such as series titles, chapter numbers, glossary notes,
              and reading progress) is stored privately in Supabase Postgres
              with Row Level Security enabled. Image files remain privately in
              the owner&apos;s Google Drive account. OAuth credentials are stored
              exclusively as server-side environment variables.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-white">
              4. Revoking Access (การเพิกถอนสิทธิ์)
            </h2>
            <p>
              The account owner may revoke KuroShelf&apos;s access to Google
              Drive at any time via Google Account Security settings (Third-party
              apps &amp; services).
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
