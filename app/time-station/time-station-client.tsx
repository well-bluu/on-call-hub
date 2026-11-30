"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  Clock3,
  LockKeyhole,
  LogIn,
  LogOut,
  Timer,
  UserRound,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { BgCircles } from "@/components/bg-circles";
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
const shortDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  month: "short",
  day: "numeric",
  year: "numeric",
});
const shortTimeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
});

const RESET_AFTER_MS = 8000;

const fmtClock = (iso: string) => clockFormat.format(new Date(iso));
const fmtShort = (iso: string) => shortTimeFormat.format(new Date(iso));
const fmtDate = (iso: string) => dateFormat.format(new Date(iso));

// 450 minutes -> "07H 30m"
const fmtWorked = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}H ${minutes % 60}m`;

const navy = "text-[#012247]";
const card =
  "rounded-[20px] bg-white shadow-[-2px_6px_10px_5px_rgba(0,0,0,0.25)]";

/* Small square icon tile used in the date/time card and the result rows */
function IconTile({
  tone,
  children,
}: {
  tone: "blue" | "green" | "red";
  children: ReactNode;
}) {
  const tones = {
    blue: "bg-[#E6EFFD] text-[#0050D3]",
    green: "bg-[#E3F4E6] text-[#007A12]",
    red: "bg-[#FBDEDE] text-[#D00000]",
  };
  return (
    <span
      aria-hidden
      className={`flex size-11 shrink-0 items-center justify-center rounded-[10px] sm:size-[65px] ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/* DATE | TIME card above the form */
function DateTimeCard() {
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
    <div
      className={`${card} flex items-center gap-2 px-3 py-4 sm:gap-3 sm:px-5`}
      aria-live="off"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <IconTile tone="blue">
          <CalendarDays className="size-6 sm:size-10" strokeWidth={2} />
        </IconTile>
        <div className={`min-w-0 ${navy}`}>
          <p className="text-sm font-semibold text-[#0050D3]">DATE</p>
          <p className="whitespace-nowrap text-sm font-bold uppercase sm:text-base">
            <span className="sm:hidden">
              {now ? shortDateFormat.format(now) : " "}
            </span>
            <span className="hidden sm:inline">
              {now ? dateFormat.format(now) : " "}
            </span>
          </p>
          <p className="text-xs font-medium uppercase sm:text-sm">
            {now ? dayFormat.format(now) : " "}
          </p>
        </div>
      </div>

      <span aria-hidden className="h-[70px] w-px bg-[#D9D9D9]" />

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <IconTile tone="blue">
          <Clock3 className="size-6 sm:size-10" strokeWidth={2} />
        </IconTile>
        <div className={`min-w-0 ${navy}`}>
          <p className="text-sm font-semibold text-[#0050D3]">TIME</p>
          <p className="whitespace-nowrap text-sm font-bold tabular-nums sm:text-[22px]">
            {now ? clockFormat.format(now) : "--:--:--"}
          </p>
        </div>
      </div>
    </div>
  );
}

/* One labelled input with an icon inside, as in Figma */
function Field({
  label,
  icon,
  ...input
}: {
  label: string;
  icon: ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-2 text-sm font-bold text-black">
      {label}
      <span className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737373]"
        >
          {icon}
        </span>
        <input
          {...input}
          className="h-12 w-full rounded-md border border-[#D9D9D9] bg-white pl-10 pr-3 text-sm font-normal text-slate-900 outline-none placeholder:text-[#737373] focus:border-2 focus:border-[#0050D3]"
        />
      </span>
    </label>
  );
}

/* Green check badge at the top of both success screens */
function SuccessBadge() {
  return (
    <span
      aria-hidden
      className="flex size-[117px] items-center justify-center rounded-full bg-[#009416] text-white shadow-[0_0_20px_6px_rgba(0,148,22,0.35)]"
    >
      <Check className="size-16" strokeWidth={3} />
    </span>
  );
}

/* One row in the timeout result card: icon, label, value */
function ResultRow({
  tone,
  icon,
  label,
  value,
}: {
  tone: "blue" | "green" | "red";
  icon: ReactNode;
  label: string;
  value: string;
}) {
  const labelColor = {
    blue: "text-[#0050D3]",
    green: "text-[#007A12]",
    red: "text-[#D00000]",
  }[tone];
  return (
    <div className="flex items-center gap-3 py-4 sm:gap-4">
      <IconTile tone={tone}>{icon}</IconTile>
      <p className={`flex-1 text-lg font-bold sm:text-2xl ${labelColor}`}>
        {label}
      </p>
      <p
        className={`text-right text-lg font-bold tabular-nums sm:text-2xl ${navy}`}
      >
        {value}
      </p>
    </div>
  );
}

function SuccessScreen({
  result,
  onDone,
}: {
  result: Success;
  onDone: () => void;
}) {
  const isIn = result.mode === "in";
  return (
    <div className="flex flex-col items-center text-center">
      <SuccessBadge />
      <h1 className="mt-4 text-2xl font-bold text-[#007A12] sm:text-4xl">
        {isIn ? "TIME-IN SUCCESSFUL!" : "TIMEOUT SUCCESSFUL!"}
      </h1>
      <p className="mt-4 text-xl text-black sm:text-[26px]">
        {isIn ? "Welcome," : "Thank you,"}
      </p>
      <p className="mt-2 text-3xl font-bold uppercase text-[#00214C] sm:text-[42px] sm:leading-tight">
        {result.workerName}
      </p>
      <p className="mt-3 text-xl text-black sm:text-[26px]">
        Your {isIn ? "time in" : "time out"} has been recorded.
      </p>

      <div role="status" className={`${card} mt-6 w-full px-5 py-5 sm:px-8`}>
        {result.mode === "in" ? (
          <>
            <div className="flex items-center justify-center gap-3">
              <IconTile tone="green">
                <Clock3 className="size-6 sm:size-10" strokeWidth={2} />
              </IconTile>
              <p className="text-xl font-bold text-[#007A12] sm:text-2xl">
                TIME-IN
              </p>
            </div>
            <p
              className={`mt-4 text-4xl font-bold tabular-nums sm:text-5xl ${navy}`}
            >
              {fmtClock(result.timeIn)}
            </p>
            {result.isLate && (
              <span className="mt-3 inline-block rounded-full border border-[#B45309] bg-[#FEF3E6] px-3 py-1 text-xs font-bold text-[#B45309]">
                LATE
              </span>
            )}
            <hr className="my-5 border-[#D9D9D9]" />
            <p className="text-xl font-bold text-[#007A12] sm:text-2xl">
              TODAY&apos;S SHIFT
            </p>
            <div className="mt-3 flex items-center justify-center gap-3">
              <IconTile tone="green">
                <CalendarDays className="size-6 sm:size-10" strokeWidth={2} />
              </IconTile>
              <p className={`text-2xl font-bold sm:text-[34px] ${navy}`}>
                {fmtShort(result.startsAt)} - {fmtShort(result.endsAt)}
              </p>
            </div>
          </>
        ) : (
          <div className="divide-y divide-[#D9D9D9] text-left">
            <ResultRow
              tone="blue"
              icon={
                <CalendarDays className="size-6 sm:size-10" strokeWidth={2} />
              }
              label="DATE"
              value={fmtDate(result.timeOut).toUpperCase()}
            />
            <ResultRow
              tone="green"
              icon={<Clock3 className="size-6 sm:size-10" strokeWidth={2} />}
              label="TIME-IN"
              value={fmtClock(result.timeIn)}
            />
            <ResultRow
              tone="red"
              icon={<Clock3 className="size-6 sm:size-10" strokeWidth={2} />}
              label="TIMEOUT"
              value={fmtClock(result.timeOut)}
            />
            <ResultRow
              tone="blue"
              icon={<Timer className="size-6 sm:size-10" strokeWidth={2} />}
              label="TOTAL HOURS WORKED"
              value={fmtWorked(result.workedMinutes)}
            />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-6 min-h-12 w-full max-w-[399px] rounded-md bg-[#0050D3] px-6 text-base font-bold text-white transition-colors duration-150 hover:bg-[#003FA7]"
      >
        DONE
      </button>
      <p className="mt-2 text-xs text-[#525252]">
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

  const switchMode = () => {
    setMode((m) => (m === "in" ? "out" : "in"));
    setError("");
    setPassword("");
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

  const isIn = mode === "in";

  return (
    <main className="relative flex min-h-svh w-full flex-col items-center justify-center gap-8 overflow-hidden bg-white px-4 py-8 lg:flex-row lg:justify-evenly lg:gap-0 lg:p-10">
      <BgCircles />

      {/* Logo, left on large screens and on top on phones */}
      <div className="relative z-10 flex justify-center">
        <BrandLogo className="w-44 lg:w-[455px]" />
      </div>

      <div className="relative z-10 flex w-full max-w-[510px] flex-col gap-10">
        {result ? (
          <SuccessScreen result={result} onDone={() => setResult(null)} />
        ) : (
          <>
            <DateTimeCard />

            <form
              onSubmit={submit}
              noValidate
              className={`${card} flex flex-col gap-5 px-6 py-10 sm:px-[58px]`}
            >
              <div>
                <h1 className="text-3xl font-bold text-[#00214C] sm:text-4xl">
                  {isIn ? "TIME-IN STATION" : "TIMEOUT STATION"}
                </h1>
                <p className="mt-4 text-sm text-black">
                  {isIn
                    ? "Please log in to record your attendance."
                    : "Please log in to record your time out."}
                </p>
              </div>

              <Field
                label="Employee ID"
                icon={<UserRound className="size-4" />}
                placeholder="Enter your employee ID"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={employeeId}
                onChange={(e) =>
                  setEmployeeId(e.target.value.replace(/\D/g, ""))
                }
              />

              <div className="flex flex-col gap-2">
                <Field
                  label="Password"
                  icon={<LockKeyhole className="size-5" />}
                  placeholder="Enter your password"
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Link
                  href="/auth/forgot-password"
                  className="self-end text-sm text-black underline-offset-2 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm font-semibold text-[#D00000]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="min-h-12 rounded-md bg-[#0050D3] px-6 text-base font-bold text-white transition-colors duration-150 hover:bg-[#003FA7] disabled:opacity-50"
              >
                {busy ? "CHECKING..." : isIn ? "TIME IN" : "TIMEOUT"}
              </button>

              {!isIn && (
                <p className="text-center text-sm text-black">
                  Your attendance is secure and monitored.
                </p>
              )}
            </form>

            {/* Switch between the time-in and timeout station */}
            <button
              type="button"
              onClick={switchMode}
              className={`mx-auto flex min-h-12 w-full max-w-[399px] items-center justify-center gap-2 rounded-md px-6 text-base font-bold text-white shadow-[-2px_6px_10px_5px_rgba(0,0,0,0.25)] transition-colors duration-150 ${
                isIn
                  ? "bg-[#D00000] hover:bg-[#A30000]"
                  : "bg-[#007A12] hover:bg-[#005C0D]"
              }`}
            >
              {isIn ? "TIME-OUT" : "TIME IN"}
              {isIn ? (
                <LogOut aria-hidden className="size-5" />
              ) : (
                <LogIn aria-hidden className="size-5" />
              )}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
