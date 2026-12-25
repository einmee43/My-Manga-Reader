"use client";

import Link from "next/link";
import { ArrowLeft, Lock, LogIn } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export function OwnerGate({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-[#0b0d12]">
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f05252]/30 bg-[#f05252]/10 text-[#ff8686]">
          <Lock className="h-6 w-6" />
        </span>
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#98a2b3]">
          หน้านี้สำหรับเจ้าของคลังเท่านั้น กรุณาเข้าสู่ระบบด้วยอีเมลเพื่ออัปโหลด
          แก้ไข หรือ Sync ตอนใหม่ครับ
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#f05252] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#f05252]/20 transition hover:bg-[#e03e3e]"
          >
            <LogIn className="h-4 w-4" />
            เข้าสู่ระบบ (เจ้าของคลัง)
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#23293a] bg-[#12151e] px-4 py-2.5 text-sm font-medium text-[#d0d5dd] hover:bg-[#181c28]"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับไปอ่านคลังเรื่อง
          </Link>
        </div>
      </main>
    </div>
  );
}
