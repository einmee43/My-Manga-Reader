"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(
      "โหมดหน้าบ้านยังไม่ต่อ Supabase Auth จริง — กดปุ่ม 'เข้าสู่โหมดพรีวิวคลังเรื่อง' ด้านล่างได้เลยครับ"
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b0d12] px-4 py-12">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-[#f05252]/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md rounded-3xl border border-[#23293a] bg-[#12151e] p-7 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f05252] text-white shadow-lg shadow-[#f05252]/30">
            <BookOpen className="h-6 w-6" strokeWidth={2.2} />
          </span>
          <h1 className="text-xl font-bold text-white">KuroShelf</h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#98a2b3]">
            <Lock className="h-3 w-3" />
            พื้นที่อ่านส่วนตัว — ปิดรับสมัครสมาชิกสาธารณะ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              อีเมล
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#d0d5dd]">
              รหัสผ่าน
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#23293a] bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:border-[#f05252] focus:outline-none"
            />
          </div>

          {notice && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
              {notice}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#f05252] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/20 transition hover:bg-[#e03e3e]"
          >
            เข้าสู่ระบบ (Supabase Auth)
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#667085]">
          <div className="h-px flex-1 bg-[#23293a]" />
          <span>หรือ</span>
          <div className="h-px flex-1 bg-[#23293a]" />
        </div>

        <button
          type="button"
          onClick={() => router.push("/")}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2a3246] bg-[#181c28] py-2.5 text-sm font-medium text-white transition hover:border-[#3c4661]"
        >
          เข้าสู่โหมดพรีวิวคลังเรื่อง
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="mt-6 text-center text-[11px] text-[#667085]">
          <Link href="/privacy" className="hover:text-[#d0d5dd]">
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
