"use client";

import { useEffect, useState } from "react";
import {
  fmtAttendanceDate,
  fmtAttendanceTime,
  fmtWorked,
  loadAttendance,
  manilaDate,
  STATUS_PILL,
  type AttendanceRow,
} from "@/lib/attendance/queries";

const card = "rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const navy = "text-[hsl(var(--dark-blue))]";

function StatusPill({ row }: { row: AttendanceRow }) {
  if (row.attendance_status === "upcoming") return null;
  const pill = STATUS_PILL[row.attendance_status];
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${pill.className}`}
    >
      {pill.label}
    </span>
  );
}

export default function AttendanceCard({ workerId }: { workerId: string }) {
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    loadAttendance(manilaDate(from), manilaDate(to))
      .then((all) => {
        if (!alive) return;
        setRows(
          all
            .filter(
              (r) =>
                r.worker_id === workerId && r.attendance_status !== "upcoming",
            )
            .sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
        );
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [workerId]);

  return (
    <section className={card}>
      <h2 className={`text-lg font-bold uppercase ${navy}`}>Attendance</h2>
      <p className="mt-1 text-xs text-slate-600">Last 30 days</p>

      {failed && (
        <p className="mt-4 text-sm font-semibold text-red-600">
          Could not load attendance. Please refresh the page.
        </p>
      )}
      {!failed && rows === null && (
        <p className="mt-4 text-sm text-slate-600">Loading attendance...</p>
      )}
      {rows?.length === 0 && (
        <p className="mt-4 text-sm text-slate-600">
          No attendance in the last 30 days.
        </p>
      )}

      {rows && rows.length > 0 && (
        <>
          {/* Phones: one card per shift */}
          <ul className="mt-4 flex flex-col gap-3 sm:hidden">
            {rows.map((r) => (
              <li
                key={r.assignment_id}
                className="rounded-lg border border-slate-200 p-3 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-bold ${navy}`}>
                    {fmtAttendanceDate(r.starts_at)} · {r.shift_name}
                  </span>
                  <StatusPill row={r} />
                </div>
                <p className="mt-1 text-slate-700">
                  In {fmtAttendanceTime(r.time_in)} · Out{" "}
                  {fmtAttendanceTime(r.time_out)} · {fmtWorked(r.worked_minutes)}
                </p>
              </li>
            ))}
          </ul>

          {/* Tablets and desktops: table */}
          <table className="mt-4 hidden w-full text-left text-sm sm:table">
            <thead>
              <tr className="text-xs font-bold uppercase text-slate-600">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Shift</th>
                <th className="py-2 pr-3">Time in</th>
                <th className="py-2 pr-3">Time out</th>
                <th className="py-2 pr-3">Hours</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((r) => (
                <tr key={r.assignment_id} className="text-slate-800">
                  <td className="py-2 pr-3 font-semibold">
                    {fmtAttendanceDate(r.starts_at)}
                  </td>
                  <td className="py-2 pr-3">{r.shift_name}</td>
                  <td className="py-2 pr-3">{fmtAttendanceTime(r.time_in)}</td>
                  <td className="py-2 pr-3">{fmtAttendanceTime(r.time_out)}</td>
                  <td className="py-2 pr-3">{fmtWorked(r.worked_minutes)}</td>
                  <td className="py-2">
                    <StatusPill row={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
