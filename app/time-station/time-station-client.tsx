"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import {
  recordAttendance,
  type StationMode,
  type StationResult,
} from "./actions";

type Success = Extract<StationResult, { ok: true }>;

const TZ = "Asia/Manila";
const clockFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  weekday: "long",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  month: "long",
  day: "numeric",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
});

const RESET_AFTER_MS = 8000;

const fmtTime = (iso: string) => timeFormat.format(new Date(iso));

// 450 minutes -> "07H 30m"
const fmtWorked = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}H ${minutes % 60}m`;

const inputClass =
  "h-12 w-full rounded-lg bg-[#E6EFFD] px-4 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-[#003FA7]/60";

function Clock() {
  // null on the server and on the first browser render, so the HTML matches.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="text-center text-[#012247]">
      <p className="text-sm font-bold uppercase">
        {now ? dayFormat.format(now) : " "}
      </p>
      <p className="text-sm">{now ? dateFormat.format(now) : " "}</p>
      <p className="mt-1 text-4xl font-extrabold tabular-nums sm:text-5xl">
        {now ? clockFormat.format(now) : "--:--:--"}
      </p>
    </div>
  );
}

function SuccessCard({
  result,
  onDone,
}: {
  result: Success;
  onDone: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 text-center text-[#012247]">
      <h1 className="text-2xl font-extrabold uppercase text-[#1FAA59] sm:text-3xl">
        {result.mode === "in" ? "Time-in successful!" : "Timeout successful!"}
      </h1>
      <p className="text-lg font-bold">
        {result.mode === "in" ? "Welcome" : "Thank you"}, {result.workerName}
      </p>

      {result.mode === "in" ? (
        <div className="w-full rounded-xl bg-[#E6EFFD] p-4">
          <p className="text-xs font-bold uppercase">Today&apos;s shift</p>
          <p className="mt-1 text-base font-bold uppercase">
            {result.shiftName}
          </p>
          <p className="text-base">
            {fmtTime(result.startsAt)} - {fmtTime(result.endsAt)}
          </p>
          <p className="mt-2 text-sm">Timed in at {fmtTime(result.timeIn)}</p>
          {result.isLate && (
            <span className="mt-3 inline-block rounded-full border border-[#FD950F] bg-[#FEF3E6] px-3 py-1 text-xs font-bold uppercase text-[#FD950F]">
              Late
            </span>
          )}
        </div>
      ) : (
        <div className="w-full rounded-xl bg-[#E3F4E6] p-4">
          <p className="text-xs font-bold uppercase">Total hours worked</p>
          <p className="mt-1 text-4xl font-extrabold">
            {fmtWorked(result.workedMinutes)}
          </p>
          <p className="mt-2 text-sm">
            {result.shiftName}: {fmtTime(result.timeIn)} -{" "}
            {fmtTime(result.timeOut)}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onDone}
        className="min-h-12 w-full rounded-lg bg-[#0050D3] px-6 text-base font-bold text-white transition-colors duration-150 hover:bg-[#003FA7]"
      >
        Done
      </button>
      <p className="text-xs text-[#737373]">
        This screen resets by itself in a few seconds.
      </p>
    </div>
  );
}

export default function TimeStationClient() {
  const [mode, setMode] = useState<StationMode>("in");
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Success | null>(null);

  // After a success, go back to an empty form by itself.
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), RESET_AFTER_MS);
    return () => clearTimeout(timer);
  }, [result]);

  const chooseMode = (next: StationMode) => {
    setMode(next);
    setError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!employeeId.trim() || !password) {
      setError("Enter your employee ID and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await recordAttendance(mode, employeeId, password);
      if (res.ok) {
        setResult(res);
        setEmployeeId("");
      } else {
        setError(res.error);
      }
    } catch {
      setError(
        "Something went wrong. Check the internet connection and try again.",
      );
    } finally {
      // Never leave a password on a shared device.
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#012247] px-4 py-8">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-[0_2px_6px_rgba(0,0,0,0.12)] sm:p-8">
        {result ? (
          <SuccessCard result={result} onDone={() => setResult(null)} />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
            <h1 className="text-center text-2xl font-extrabold uppercase text-[#012247]">
              {mode === "in" ? "Time-in station" : "Timeout station"}
            </h1>

            <div
              role="group"
              aria-label="Time in or time out"
              className="grid grid-cols-2 gap-1 rounded-lg bg-[#E6EFFD] p-1"
            >
              {(["in", "out"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => chooseMode(m)}
                  className={`min-h-11 rounded-md text-sm font-bold uppercase transition-colors ${
                    mode === m
                      ? "bg-[#0050D3] text-white"
                      : "text-[#0050D3] hover:bg-white"
                  }`}
                >
                  {m === "in" ? "Time in" : "Time out"}
                </button>
              ))}
            </div>

            <Clock />

            <label className="flex flex-col gap-1 text-xs font-bold uppercase text-[#012247]">
              Employee ID
              <input
                className={inputClass}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={employeeId}
                onChange={(e) =>
                  setEmployeeId(e.target.value.replace(/\D/g, ""))
                }
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-bold uppercase text-[#012247]">
              Password
              <input
                className={inputClass}
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="min-h-12 rounded-lg bg-[#0050D3] px-6 text-base font-bold uppercase text-white transition-colors duration-150 hover:bg-[#003FA7] disabled:opacity-50"
            >
              {busy ? "Checking..." : mode === "in" ? "Time in" : "Time out"}
            </button>

            {error && (
              <p
                role="alert"
                className="text-center text-sm font-semibold text-[#FF0000]"
              >
                {error}
              </p>
            )}

            <Link
              href="/auth/forgot-password"
              className="text-center text-sm font-semibold text-[#0050D3] underline"
            >
              Forgot Password?
            </Link>
          </form>
        )}
      </div>
    </main>
  );
}
