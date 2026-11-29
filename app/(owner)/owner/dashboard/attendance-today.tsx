"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import { loadAttendance, manilaDate } from "@/lib/attendance/queries";

type Counts = { timedIn: number; expected: number };

export default function AttendanceToday() {
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    let alive = true;
    const today = manilaDate(new Date());
    loadAttendance(today, today)
      .then((rows) => {
        if (!alive) return;
        const expected = rows.filter((r) => r.attendance_status !== "upcoming");
        setCounts({
          expected: expected.length,
          timedIn: expected.filter((r) =>
            ["present", "late", "on_shift"].includes(r.attendance_status),
          ).length,
        });
      })
      .catch(() => {
        if (alive) setCounts(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const allIn = counts !== null && counts.timedIn === counts.expected;
  const tone = allIn
    ? "border-[#15803D] bg-[#E3F4E6] text-[#15803D]"
    : "border-[#B45309] bg-[#FEF3E6] text-[#B45309]";

  return (
    <Link
      href="/owner/workers"
      className={`flex items-center gap-4 rounded-xl border p-4 shadow-[0_2px_6px_rgba(0,0,0,0.12)] transition hover:brightness-95 ${tone}`}
    >
      <UserCheck className="size-8 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase">Attendance today</p>
        <p className="text-2xl font-extrabold leading-tight text-[hsl(var(--dark-blue))]">
          {counts ? `${counts.timedIn} / ${counts.expected}` : "—"}
        </p>
        <p className="text-xs text-[hsl(var(--dark-blue))]">
          {counts && counts.expected === 0
            ? "No shifts have started yet today"
            : "timed in / expected so far"}
        </p>
      </div>
    </Link>
  );
}
