import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type AttendanceStatus =
  | "upcoming"
  | "on_shift"
  | "present"
  | "late"
  | "no_show"
  | "missing_timeout";

type Generated =
  Database["public"]["Functions"]["list_attendance"]["Returns"][number];

// The generated types say these are always filled in, but they are null for
// no-shows, upcoming shifts and anyone who hasn't timed out yet.
export type AttendanceRow = Omit<
  Generated,
  "time_in" | "time_out" | "worked_minutes" | "attendance_status"
> & {
  time_in: string | null;
  time_out: string | null;
  worked_minutes: number | null;
  attendance_status: AttendanceStatus;
};

// YYYY-MM-DD in Manila time, whatever the browser's time zone.
export function manilaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(
    d,
  );
}

// from and to are YYYY-MM-DD, at most 2 months apart.
export async function loadAttendance(
  from: string,
  to: string,
): Promise<AttendanceRow[]> {
  const { data, error } = await createClient().rpc("list_attendance", {
    p_from: from,
    p_to: to,
  });
  if (error) throw error;
  return (data ?? []) as AttendanceRow[];
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "2-digit",
  minute: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
});

export const fmtAttendanceTime = (iso: string | null) =>
  iso ? timeFormat.format(new Date(iso)) : "-";

export const fmtAttendanceDate = (iso: string) =>
  dateFormat.format(new Date(iso));

// 450 -> "7h 30m"
export const fmtWorked = (minutes: number | null) =>
  minutes == null ? "-" : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export const STATUS_PILL: Record<
  Exclude<AttendanceStatus, "upcoming">,
  { label: string; className: string }
> = {
  present: {
    label: "PRESENT",
    className: "border-[#15803D] bg-[#E3F4E6] text-[#15803D]",
  },
  late: {
    label: "LATE",
    className: "border-[#B45309] bg-[#FEF3E6] text-[#B45309]",
  },
  on_shift: {
    label: "ON SHIFT",
    className: "border-[#0050D3] bg-[#E6EFFD] text-[#0050D3]",
  },
  no_show: {
    label: "NO-SHOW",
    className: "border-[#C00000] bg-[#FBDEDE] text-[#C00000]",
  },
  missing_timeout: {
    label: "NO TIMEOUT",
    className: "border-[#C00000] bg-[#FBDEDE] text-[#C00000]",
  },
};
