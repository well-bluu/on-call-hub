"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { StaticImageData } from "next/image";
import { ChevronDown, ChevronLeft, ChevronRight, Users } from "lucide-react";
import bannerImage from "@/components/assets/images/shift-management-banner.png";
import { createClient } from "@/lib/supabase/client";
import { manilaToday, toLocalKey, toLocalTime } from "@/lib/shifts/format";
import { CancellationRequests } from "./cancellation-requests";
import { ConfirmDialog } from "@/components/confirm-dialog";

type AssignmentWithName = {
  response_status: string;
  profiles: { first_name: string | null; last_name: string | null } | null;
};

const workerNames = (
  assignments: AssignmentWithName[] | null,
  status: "accepted" | "pending",
) =>
  (assignments ?? [])
    .filter((a) => a.response_status === status)
    .map((a) =>
      [a.profiles?.first_name, a.profiles?.last_name].filter(Boolean).join(" "),
    )
    .filter(Boolean);

/* Shift types */

interface ShiftRow {
  id: string;
  date: string;
  start: string;
  end: string;
  task: string;
  required: number;
  filled: number;
  notes?: string;
  status: string;
  startsAt: string;
  endsAt: string;
  booked: string[];
  waiting: string[];
}

interface CalendarShift {
  time: string;
  label: string;
  color: ShiftColor;
  required: number;
  status: string;
}

const TASKS = ["Coating", "Packaging", "Mixing", "Ice Cream Production"];

const WORKER_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({
  value: String(n),
  label: String(n),
}));

const SHIFT_STYLES: Record<
  ShiftColor,
  { bg: string; border: string; text: string; badge: string }
> = {
  green: {
    bg: "bg-[#E5F8EC]",
    border: "border-[#1FAA59]",
    text: "text-[#15803D]",
    badge: "bg-[#1FAA59]",
  },
  grey: {
    bg: "bg-slate-100",
    border: "border-slate-400",
    text: "text-slate-600",
    badge: "bg-slate-500",
  },
  orange: {
    bg: "bg-[#FEF3E6]",
    border: "border-[#FD950F]",
    text: "text-[#B45309]",
    badge: "bg-[#FD950F]",
  },
};

type ShiftColor = "green" | "orange" | "grey";

const COLOR_BY_STATUS: Record<string, ShiftColor> = {
  Filled: "green",
  Open: "orange",
  Past: "grey",
};

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THURS", "FRI", "SAT"];

const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

/* Helpers */
const pad = (n: number) => n.toString().padStart(2, "0");

const toKey = (y: number, m: number, d: number) =>
  `${y}-${pad(m + 1)}-${pad(d)}`;

function fmtTime(t: string, lower = false) {
  const [h, m] = t.split(":").map(Number);
  const s = `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
  return lower ? s.toLowerCase() : s;
}

function parseKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function fmtDate(key: string) {
  return parseKey(key)
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
}

function fmtDateShort(key: string) {
  return parseKey(key).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface Cell {
  day: number;
  monthOffset: -1 | 0 | 1;
  key: string;
}

function buildMonthGrid(year: number, month: number): Cell[] {
  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const cells: Cell[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = daysInPrev - i;
    const m = month === 0 ? 11 : month - 1;
    const y = month === 0 ? year - 1 : year;
    cells.push({ day, monthOffset: -1, key: toKey(y, m, day) });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ day, monthOffset: 0, key: toKey(year, month, day) });
  }
  let next = 1;
  while (cells.length % 7 !== 0) {
    const m = month === 11 ? 0 : month + 1;
    const y = month === 11 ? year + 1 : year;
    cells.push({ day: next, monthOffset: 1, key: toKey(y, m, next) });
    next++;
  }
  return cells;
}

/* Time input helpers */
type Period = "AM" | "PM";

/* Convert HH:mm (24-hour) to typed text and AM or PM */
function to12h(t: string): { text: string; period: Period } {
  const [h, m] = t.split(":").map(Number);
  return { text: `${h % 12 || 12}:${pad(m)}`, period: h >= 12 ? "PM" : "AM" };
}

function to24h(h: number, m: number, period: Period) {
  return `${pad((h % 12) + (period === "PM" ? 12 : 0))}:${pad(m)}`;
}

function formatTypedTime(raw: string) {
  if (raw.includes(":")) {
    const [hour, minute = ""] = raw.split(":");
    return `${hour.replace(/\D/g, "").slice(0, 2)}:${minute.replace(/\D/g, "").slice(0, 2)}`;
  }
  const d = raw.replace(/\D/g, "").slice(0, 4);
  if (d.length <= 2) return d;
  if (d.length === 3) {
    const twoDigitHour =
      Number(d.slice(0, 2)) >= 10 && Number(d.slice(0, 2)) <= 12;
    return twoDigitHour ? `${d.slice(0, 2)}:${d[2]}` : `${d[0]}:${d.slice(1)}`;
  }
  return `${d.slice(0, 2)}:${d.slice(2)}`;
}

/* Returns the hour (1-12) and minute, or null while the typed time is incomplete or invalid */
function parseTime(text: string): { h: number; m: number } | null {
  let hourText = text;
  let minuteText = "00";

  if (text.includes(":")) {
    [hourText, minuteText] = text.split(":");
    if (minuteText.length !== 2) return null;
  }

  if (!/^\d{1,2}$/.test(hourText) || !/^\d{2}$/.test(minuteText)) return null;

  const h = Number(hourText);
  const m = Number(minuteText);
  return h >= 1 && h <= 12 && m <= 59 ? { h, m } : null;
}

/* Shared styles */
const card =
  "rounded-xl border border-[#D9D9D9] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]";
const navy = "text-[hsl(var(--dark-blue))]";

const inputClass =
  "h-8 w-full rounded-lg bg-[#E6EEFC] px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-700";
const popoverClass =
  "absolute left-0 top-full z-30 mt-1 rounded-lg border border-[#D9D9D9] bg-white shadow-[0_6px_18px_rgba(1,34,71,0.18)]";

/* Shift management banner (remove if the owner layout already renders it) */
function Banner({ image }: { image: StaticImageData }) {
  return (
    <div
      className={`relative flex min-h-[150px] items-center overflow-hidden bg-cover bg-[position:right_center] px-9 ${card}`}
      style={{ backgroundImage: `url(${image.src})` }}
    >
      {/* Phones: fade the picture so the title stays readable */}
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-white/10 sm:hidden"
      />
      <div className="relative max-w-md">
        <h1
          className={`text-2xl sm:text-4xl font-extrabold uppercase leading-none ${navy}`}
        >
          Shift Management
        </h1>
        <p className={`mt-2 text-sm font-medium ${navy}`}>
          Manage shift schedules and assign <br />
          workers efficiently.
        </p>
      </div>
    </div>
  );
}

/* ==========================================
   DISMISS POPUP
========================================== */

function useDismiss(
  ref: React.RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, ref, close]);
}

/* ==========================================
   DROPDOWN
========================================== */

function Dropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${inputClass} flex items-center justify-between text-left`}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <ChevronDown
          className={`size-4 shrink-0 ${navy} transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={`${popoverClass} max-h-56 w-full overflow-y-auto py-1`}
        >
          {options.map((o) => {
            const isSel = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={isSel}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-sm ${
                    isSel
                      ? `bg-[#C9DAF5] font-bold ${navy}`
                      : "text-slate-900 hover:bg-[#E6EEFC]"
                  }`}
                >
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ==========================================
   DATE PICKER
========================================== */

function DatePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  /* Fixed fallback month, replaced with the current month after mounting */
  const [view, setView] = useState(() => {
    const start = value ? parseKey(value) : new Date(2026, 0, 1);
    return new Date(start.getFullYear(), start.getMonth(), 1);
  });
  const [todayKey, setTodayKey] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  /* DYNAMIC: Today's date is read on the client after mounting (new Date() can't run during render in Next.js) */
  useEffect(() => {
    const now = manilaToday();
    setTodayKey(toKey(now.getFullYear(), now.getMonth(), now.getDate()));
    if (!value) setView(new Date(now.getFullYear(), now.getMonth(), 1));
    // Run once after mounting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const year = view.getFullYear();
  const month = view.getMonth();
  const cells = buildMonthGrid(year, month);
  const navBtn =
    "flex size-7 items-center justify-center rounded-full bg-[#012247] text-white transition-colors hover:bg-[#0050D3]";

  return (
    <div ref={ref} className="relative">
      {/* Date input */}
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${inputClass} flex items-center justify-between text-left`}
      >
        <span className="truncate">{value ? fmtDateShort(value) : ""}</span>
        <ChevronDown
          className={`size-4 shrink-0 ${navy} transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {/* Calendar popup */}
      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className={`${popoverClass} w-64 p-3`}
        >
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setView(new Date(year, month - 1, 1))}
              className={navBtn}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className={`text-sm font-extrabold ${navy}`}>
              {MONTHS[month]} {year}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setView(new Date(year, month + 1, 1))}
              className={navBtn}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>

          <div className="mt-2 border-t border-[#012247]" />

          <div className="grid grid-cols-7 py-2 text-center">
            {WEEKDAYS.map((d) => (
              <span key={d} className="text-xs font-medium text-neutral-500">
                {d.slice(0, 3)}
              </span>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map(({ day, monthOffset, key }) => {
              const isSel = key === value;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                  className={`flex size-8 items-center justify-center rounded-md text-xs font-medium ${
                    isSel
                      ? "bg-[#012247] text-white"
                      : `hover:bg-[#E6EEFC] ${
                          monthOffset !== 0
                            ? "text-neutral-600"
                            : "text-slate-900"
                        } ${key === todayKey ? "border border-[#012247]" : ""}`
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================
   TIME INPUT
========================================== */

function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const initial = value ? to12h(value) : { text: "", period: "AM" as Period };
  const [text, setText] = useState(initial.text);
  const [period, setPeriod] = useState<Period>(initial.period);
  const [touched, setTouched] = useState(false);
  const lastEmitted = useRef(value);

  /* Keep the field in sync when the form is reset from outside */
  useEffect(() => {
    if (value === lastEmitted.current) return;

    lastEmitted.current = value;
    const next = value ? to12h(value) : { text: "", period: "AM" as Period };
    setText(next.text);
    setPeriod(next.period);
    setTouched(false);
  }, [value]);

  /* Send HH:mm to the form (empty while the typed time is incomplete or invalid) */
  const commit = (nextText: string, nextPeriod: Period) => {
    const parsed = parseTime(nextText);
    const out = parsed ? to24h(parsed.h, parsed.m, nextPeriod) : "";

    lastEmitted.current = out;
    onChange(out);
  };

  const invalid = touched && text !== "" && parseTime(text) === null;

  return (
    <div
      className={`flex h-8 w-full items-center gap-2 rounded-lg bg-[#E6EEFC] pl-3 pr-1 focus-within:ring-2 focus-within:ring-blue-700 ${
        invalid ? "ring-2 ring-red-500" : ""
      }`}
    >
      {/* Typed time */}
      <input
        aria-label={label}
        aria-invalid={invalid}
        inputMode="numeric"
        autoComplete="off"
        placeholder="h:mm"
        maxLength={5}
        value={text}
        onChange={(e) => {
          const next = formatTypedTime(e.target.value);

          setText(next);
          commit(next, period);
        }}
        onBlur={() => {
          const parsed = parseTime(text);

          if (parsed) setText(`${parsed.h}:${pad(parsed.m)}`);
          setTouched(true);
        }}
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-600"
      />

      {/* AM / PM toggle */}
      <div
        role="group"
        aria-label={`${label} AM or PM`}
        className="flex shrink-0 gap-0.5"
      >
        {(["AM", "PM"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => {
              setPeriod(p);
              commit(text, p);
            }}
            className={`h-6 rounded-md px-2 text-xs font-bold transition-colors ${
              period === p
                ? "bg-[#012247] text-white"
                : `${navy} hover:bg-[#C9DAF5]`
            }`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ==========================================
   FORM
========================================== */

const EMPTY_FORM = {
  name: "",
  date: "",
  start: "",
  end: "",
  required: "",
  notes: "",
};

type FormState = typeof EMPTY_FORM;

/* Reusable field label */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <span
        className={`pl-3 text-[13px] font-bold uppercase leading-4 ${navy}`}
      >
        {label}
      </span>
      {children}
    </div>
  );
}

/* Add shift form */
function AddShiftForm({ onAdd }: { onAdd: (f: FormState) => Promise<void> }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const update = (key: keyof FormState) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v }));

  /* TODO: Submit form data to database (handled in addShift on the page) */
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.date || !form.start || !form.end) {
      setError(
        "Please choose a shift name and date, and enter a valid start and end time (e.g. 6:00 AM).",
      );
      return;
    }
    if (form.end === form.start) {
      setError("Start and end time cannot be the same.");
      return;
    }
    setError("");
    setNotice("");
    setSaving(true);
    void onAdd(form)
      .then(() => {
        setForm(EMPTY_FORM);
        setNotice("Shift added. Offers sent to available workers.");
      })
      .catch(() => {
        setError("Could not add the shift. Please try again.");
      })
      .finally(() => setSaving(false));
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setError("");
  };

  return (
    <form onSubmit={submit} className={`p-6 ${card}`}>
      <h2 className={`px-1 text-[22px] font-bold uppercase leading-7 ${navy}`}>
        Add Shift
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-7 md:grid-cols-3">
        {/* Shift name */}
        <Field label="Shift Name">
          <Dropdown
            label="Shift name"
            value={form.name}
            onChange={update("name")}
            options={TASKS.map((t) => ({ value: t, label: t }))}
          />
        </Field>

        {/* Date */}
        <Field label="Date">
          <DatePicker
            label="Date"
            value={form.date}
            onChange={update("date")}
          />
        </Field>

        {/* Start time */}
        <Field label="Start Time">
          <TimeInput
            label="Start time"
            value={form.start}
            onChange={update("start")}
          />
        </Field>

        {/* End time */}
        <Field label="End Time">
          <TimeInput
            label="End time"
            value={form.end}
            onChange={update("end")}
          />
        </Field>

        {/* Required workers */}
        <Field label="Required Workers">
          <Dropdown
            label="Required workers"
            value={form.required}
            onChange={update("required")}
            options={WORKER_OPTIONS}
          />
        </Field>

        {/* Notes */}
        <Field label="Notes (Optional)">
          <textarea
            aria-label="Notes"
            className={`${inputClass} h-[72px] resize-none py-2`}
            value={form.notes}
            onChange={(e) => update("notes")(e.target.value)}
          />
        </Field>
      </div>

      {/* Reset and Add Shift buttons */}
      <div className="mt-6 flex items-center justify-end gap-4">
        {error && (
          <p
            role="alert"
            className="mr-auto text-xs font-semibold text-red-600"
          >
            {error}
          </p>
        )}
        {notice && !error && (
          <p
            role="status"
            className="mr-auto text-xs font-semibold text-green-800"
          >
            {notice}
          </p>
        )}

        <button
          type="button"
          onClick={reset}
          className={`h-8 rounded-lg border
border-slate-300 bg-white px-4 text-sm font-bold uppercase ${navy} hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`}
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-10 min-w-[123px] rounded-lg bg-[#0050D3] px-4 text-sm font-bold uppercase text-white hover:bg-[#0043b0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          {saving ? "Adding..." : "Add Shift"}
        </button>
      </div>
    </form>
  );
}

const GRID =
  "grid grid-cols-[1.1fr_1.4fr_1fr_1.3fr_1fr_0.9fr] items-center gap-2";

const HEADERS = [
  "Date",
  "Time",
  "Filled / Required",
  "Task",
  "Status",
  "Actions",
];

// Colours and label for a row. A shift whose end time has passed is "Past".
function rowTone(r: ShiftRow, now: number) {
  if (r.status === "cancelled") {
    return {
      row: "bg-slate-100",
      text: "text-slate-600",
      pill: "border-slate-500",
      label: "Cancelled",
    };
  }
  if (r.status === "completed" || new Date(r.endsAt).getTime() < now) {
    return {
      row: "bg-slate-100",
      text: "text-slate-700",
      pill: "border-slate-500",
      label: "Past",
    };
  }
  if (r.status === "filled") {
    return {
      row: "bg-[#E3F2E7]",
      text: "text-[#0E7A18]",
      pill: "border-[#0E7A18]",
      label: "Filled",
    };
  }
  return {
    row: "bg-[#FEF1E4]",
    text: "text-[#B45309]",
    pill: "border-[#B45309]",
    label: "Open",
  };
}

function WorkerChips({
  booked,
  waiting,
  className = "",
}: {
  booked: string[];
  waiting: string[];
  className?: string;
}) {
  if (booked.length === 0 && waiting.length === 0) {
    return (
      <p className={`text-xs font-medium normal-case ${className}`}>
        No workers yet
      </p>
    );
  }
  return (
    <ul
      className={`flex flex-wrap gap-1.5 text-xs font-semibold normal-case ${className}`}
      aria-label="Workers on this shift"
    >
      {booked.map((name) => (
        <li
          key={`b-${name}`}
          className="rounded-md bg-white px-2 py-0.5 text-slate-900"
        >
          {name}
        </li>
      ))}
      {waiting.map((name) => (
        <li
          key={`w-${name}`}
          className="rounded-md border border-dashed border-slate-500 px-2 py-0.5 text-slate-700"
        >
          {name} (waiting)
        </li>
      ))}
    </ul>
  );
}

function ShiftActions({
  row,
  now,
  onEdit,
  onCancel,
  className,
}: {
  row: ShiftRow;
  now: number;
  onEdit: (row: ShiftRow) => void;
  onCancel: (row: ShiftRow) => void;
  className: string;
}) {
  const editable =
    (row.status === "open" || row.status === "filled") &&
    new Date(row.endsAt).getTime() >= now;
  if (!editable) return <span className={className} />;
  return (
    <span className={className}>
      <button type="button" onClick={() => onEdit(row)} className="underline">
        Edit
      </button>
      <button type="button" onClick={() => onCancel(row)} className="underline">
        Cancel
      </button>
    </span>
  );
}

function ShiftsTable({
  id,
  title,
  linkLabel,
  onLinkClick,
  rows,
  now,
  onEdit,
  onCancel,
}: {
  id?: string;
  title: string;
  linkLabel: string;
  onLinkClick: () => void;
  rows: ShiftRow[];
  now: number;
  onEdit: (row: ShiftRow) => void;
  onCancel: (row: ShiftRow) => void;
}) {
  return (
    <section
      id={id}
      className={`min-w-0 scroll-mt-6 px-4 py-6 sm:px-7 ${card}`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2
          className={`mt-3 text-[22px] font-bold uppercase leading-7 ${navy}`}
        >
          {title}
        </h2>
        <button
          type="button"
          onClick={onLinkClick}
          className="text-xs font-semibold text-blue-700 underline"
        >
          {linkLabel}
        </button>
      </div>

      {rows.length === 0 && (
        <p className="py-6 text-center text-sm text-slate-600">
          No shifts yet.
        </p>
      )}

      {/* Phones: one card per shift */}
      <ul className="mt-6 flex flex-col gap-4 md:hidden">
        {rows.map((r) => {
          const tone = rowTone(r, now);
          return (
            <li
              key={r.id}
              className={`rounded-xl p-4 text-sm font-bold ${tone.row} ${tone.text}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="uppercase">{r.task}</span>
                <span
                  className={`rounded-lg border-2 px-3 py-1 text-xs uppercase leading-none ${tone.pill}`}
                >
                  {tone.label}
                </span>
              </div>
              <p className="mt-2">{fmtDate(r.date)}</p>
              <p>
                {fmtTime(r.start)} - {fmtTime(r.end)}
              </p>
              <p>
                {r.filled}/{r.required} filled
              </p>
              <WorkerChips
                booked={r.booked}
                waiting={r.waiting}
                className="mt-2"
              />
              <ShiftActions
                row={r}
                now={now}
                onEdit={onEdit}
                onCancel={onCancel}
                className="mt-3 flex gap-4 text-xs"
              />
            </li>
          );
        })}
      </ul>

      {/* Tablets and desktops: table */}
      <div className="mt-6 hidden overflow-x-auto md:block">
        <div className="min-w-[48rem]">
          <div className={GRID}>
            {HEADERS.map((h) => (
              <span
                key={h}
                className={`justify-self-center whitespace-nowrap rounded-lg bg-[#C9DAF5] px-3 py-1 text-sm font-bold uppercase ${navy}`}
              >
                {h}
              </span>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-8">
            {rows.map((r) => {
              const tone = rowTone(r, now);
              return (
                <div
                  key={r.id}
                  className={`${GRID} min-h-[60px] rounded-xl py-3 text-[17px] font-bold uppercase ${tone.row} ${tone.text}`}
                >
                  <span className="text-center">{fmtDate(r.date)}</span>
                  <span className="text-center">
                    {fmtTime(r.start)} - {fmtTime(r.end)}
                  </span>
                  <div className="flex flex-col items-center gap-1.5">
                    <span>
                      {r.filled}/{r.required}
                    </span>
                    <WorkerChips
                      booked={r.booked}
                      waiting={r.waiting}
                      className="justify-center"
                    />
                  </div>
                  <span className="text-center">{r.task}</span>
                  <span
                    className={`justify-self-center rounded-lg border-2 px-4 py-1.5 leading-none ${tone.pill}`}
                  >
                    {tone.label}
                  </span>
                  <ShiftActions
                    row={r}
                    now={now}
                    onEdit={onEdit}
                    onCancel={onCancel}
                    className="flex justify-center gap-3 text-xs normal-case"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* Shift calendar (only needs Record<yyyy-mm-dd, CalendarShift>) */
function ShiftCalendar({
  shifts,
}: {
  shifts: Record<string, CalendarShift[]>;
}) {
  const [current, setCurrent] = useState(new Date(2026, 6, 1));
  useEffect(() => {
    const today = manilaToday();
    setCurrent(new Date(today.getFullYear(), today.getMonth(), 1));
  }, []);
  const year = current.getFullYear();
  const month = current.getMonth();
  const cells = buildMonthGrid(year, month);

  /* TODO: If shifts are fetched per month, refetch when year or month changes */

  const navBtn =
    "flex size-12 items-center justify-center rounded-full bg-[#012247] text-white transition-colors hover:bg-[#0050D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

  const upcomingList = Object.keys(shifts)
    .sort()
    .flatMap((key) =>
      shifts[key]
        .filter((e) => e.status !== "Past")
        .map((e, i) => ({ id: `${key}-${i}`, key, ...e })),
    );

  return (
    <section className="rounded-[20px] border-2 border-[#012247] bg-white p-6 shadow-[0_4px_14px_rgba(0,0,0,0.08)]">
      {/* Phones: one line per upcoming shift */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {upcomingList.map((e) => (
          <li
            key={e.id}
            className={`rounded-lg border-2 p-3 text-xs ${SHIFT_STYLES[e.color].bg} ${SHIFT_STYLES[e.color].border}`}
          >
            <p className="font-bold">{fmtDate(e.key)}</p>
            <p className="uppercase">
              {e.label} · {e.time}
            </p>
            <p className={`font-semibold ${SHIFT_STYLES[e.color].text}`}>
              {e.status}
            </p>
          </li>
        ))}
        {upcomingList.length === 0 && (
          <li className="text-center text-sm text-slate-600">
            No upcoming shifts.
          </li>
        )}
      </ul>

      {/* Month navigation */}
      <div className="hidden items-center justify-between sm:flex">
        {" "}
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setCurrent(new Date(year, month - 1, 1))}
          className={navBtn}
        >
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <h2 className={`text-3xl font-extrabold ${navy}`}>
          {MONTHS[month]} {year}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setCurrent(new Date(year, month + 1, 1))}
          className={navBtn}
        >
          <ChevronRight className="size-6" aria-hidden />
        </button>
      </div>

      <div className="mt-4 hidden border-t border-[#012247] sm:block" />

      {/* Weekday labels */}
      <div className="hidden grid-cols-7 gap-1 py-3 text-center sm:grid">
        {" "}
        {WEEKDAYS.map((d) => (
          <span key={d} className="text-xs font-medium text-neutral-500">
            {d}
          </span>
        ))}
      </div>

      <div className="hidden grid-cols-7 gap-1 sm:grid">
        {cells.map(({ day, monthOffset, key }) => {
          const entries = shifts[key];
          const other = monthOffset !== 0;

          /* Day without a shift */
          if (!entries?.length) {
            return (
              <div
                key={key}
                className="min-h-28 rounded-[3px] border-2 border-[#D3D3D3] bg-white p-2 pr-3 text-right"
              >
                <span
                  className={`text-sm font-medium ${
                    other ? "text-neutral-600" : "text-slate-900"
                  }`}
                >
                  {day}
                </span>
              </div>
            );
          }

          /* Day with a shift */
          const shift = entries[0];
          const s = SHIFT_STYLES[shift.color];
          return (
            <div
              key={key}
              className={`flex min-h-28 flex-col justify-between rounded-[3px] border-2 p-1.5 transition hover:brightness-95 ${s.bg} ${s.border}`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="flex min-w-0 items-center gap-1">
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${s.border} bg-white/60 ${s.text}`}
                  >
                    <Users className="size-3" aria-hidden />
                  </span>
                </span>
                <span className="pr-1.5 text-sm font-medium leading-5 text-slate-900">
                  {day}
                </span>
              </div>

              <div className="text-center text-xs leading-[13px] text-slate-900">
                <p>{shift.time}</p>
                <p className="uppercase">{shift.label}</p>
                <p>{shift.required} workers needed</p>
                {entries.length > 1 && (
                  <p className={`font-semibold ${s.text}`}>
                    +{entries.length - 1} more shifts
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function EditShiftDialog({
  row,
  onClose,
  onSaved,
}: {
  row: ShiftRow;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(row.task);
  const [notes, setNotes] = useState(row.notes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Shift name is required.");
      return;
    }
    setSaving(true);
    const { error: saveError } = await createClient()
      .from("shifts")
      .update({ shift_name: name.trim(), notes: notes.trim() || null })
      .eq("id", row.id);
    setSaving(false);
    if (saveError) {
      setError(
        saveError.message.includes("can no longer be changed")
          ? "This shift is cancelled or completed and can't be edited."
          : "Could not save. Please try again.",
      );
      return;
    }
    await onSaved();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <form onSubmit={save} className={`w-full max-w-md p-6 ${card}`}>
        <h2 className={`text-lg font-bold uppercase ${navy}`}>Edit Shift</h2>
        <p className="mt-1 text-xs text-slate-600">
          To change the date, time or number of workers, cancel this shift and
          create a new one.
        </p>
        <label className="mt-4 block text-sm font-semibold">
          Shift name
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="mt-3 block text-sm font-semibold">
          Notes
          <textarea
            className={inputClass}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-4 py-2 text-sm"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* Owner Shift Management page */
export default function OwnerShiftManagementPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<ShiftRow[]>([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const [pageError, setPageError] = useState("");
  const [editing, setEditing] = useState<ShiftRow | null>(null);
  const [cancelling, setCancelling] = useState<ShiftRow | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

  const loadShifts = useCallback(async () => {
    const { data, error } = await createClient()
      .from("shifts")
      .select(
        "id, shift_name, starts_at, ends_at, required_workers, notes, status, shift_assignments(response_status, profiles(first_name, last_name))",
      )
      .order("starts_at");
    if (error) {
      setPageError("Could not load shifts. Please refresh the page.");
      return;
    }
    setPageError("");
    setLoadedAt(Date.now());
    setRows(
      data.map((shift) => {
        const start = new Date(shift.starts_at);
        const end = new Date(shift.ends_at);
        return {
          id: shift.id,
          date: toLocalKey(start),
          start: toLocalTime(start),
          end: toLocalTime(end),
          task: shift.shift_name,
          required: shift.required_workers,
          filled: shift.shift_assignments.filter(
            (a) => a.response_status === "accepted",
          ).length,
          notes: shift.notes ?? undefined,
          status: shift.status,
          startsAt: shift.starts_at,
          endsAt: shift.ends_at,
          booked: workerNames(shift.shift_assignments, "accepted"),
          waiting: workerNames(shift.shift_assignments, "pending"),
        };
      }),
    );
  }, []);

  useEffect(() => {
    void loadShifts();
  }, [loadShifts]);

  const sorted = rows;
  const upcoming = sorted.filter(
    (row) =>
      row.status !== "cancelled" &&
      new Date(row.startsAt).getTime() >= loadedAt,
  );
  const calendar: Record<string, CalendarShift[]> = {};
  for (const row of sorted) {
    if (row.status === "cancelled") continue;
    const status = rowTone(row, loadedAt).label;
    (calendar[row.date] ??= []).push({
      time: `${fmtTime(row.start, true)} - ${fmtTime(row.end, true)}`,
      label: row.task,
      color: COLOR_BY_STATUS[status] ?? "grey",
      required: row.required,
      status,
    });
  }
  const addShift = async (f: FormState) => {
    const required = Math.max(1, Number(f.required) || 1);
    // The form's date and times are Philippine time (UTC+8), whatever the browser's time zone.
    const startDate = new Date(`${f.date}T${f.start}:00+08:00`);
    let endDate = new Date(`${f.date}T${f.end}:00+08:00`);
    // An end at or before the start means the shift ends the next day.
    if (endDate <= startDate)
      endDate = new Date(endDate.getTime() + 24 * 60 * 60 * 1000);

    const { error } = await supabase.from("shifts").insert({
      shift_name: f.name,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      required_workers: required,
      notes: f.notes.trim() || null,
    });

    if (error) {
      throw new Error(
        error.message.includes("in the past")
          ? "This shift starts in the past. Pick a later date or time."
          : "Unable to create the shift. Please try again.",
      );
    }
    await loadShifts();
  };

  const cancelShift = async (row: ShiftRow) => setCancelling(row);

  const confirmCancel = async (row: ShiftRow) => {
    const { error } = await supabase.rpc("cancel_shift", {
      p_shift_id: row.id,
    });
    if (error) {
      setPageError("Could not cancel the shift. Please try again.");
      return;
    }
    await loadShifts();
  };

  return (
    <div className="flex flex-col gap-10">
      <Banner image={bannerImage} />
      {cancelling && (
        <ConfirmDialog
          title={`Cancel ${cancelling.task}?`}
          message={`${fmtDate(cancelling.date)}. Pending offers will be withdrawn.`}
          confirmLabel="Cancel shift"
          cancelLabel="Keep shift"
          danger
          onConfirm={() => confirmCancel(cancelling)}
          onClose={() => setCancelling(null)}
        />
      )}

      {pageError && (
        <p className="text-sm font-semibold text-red-600">{pageError}</p>
      )}
      <CancellationRequests onChanged={loadShifts} />
      <AddShiftForm onAdd={addShift} />

      {/* Upcoming shifts */}
      <ShiftsTable
        title="Upcoming Shifts"
        linkLabel="View All"
        onLinkClick={() => {
          setShowAllRows(true);
          document
            .getElementById("all-shifts")
            ?.scrollIntoView({ behavior: "smooth" });
        }}
        rows={upcoming.slice(0, 2)}
        now={loadedAt}
        onEdit={setEditing}
        onCancel={cancelShift}
      />

      <div className="flex flex-col gap-6">
        {/* All shifts */}
        <ShiftsTable
          id="all-shifts"
          title="All Shifts"
          linkLabel={showAllRows ? "Show Less" : "View All"}
          onLinkClick={() => setShowAllRows((v) => !v)}
          rows={showAllRows ? sorted : [...sorted].reverse().slice(0, 2)}
          now={loadedAt}
          onEdit={setEditing}
          onCancel={cancelShift}
        />

        {/* Shift calendar */}
        <ShiftCalendar shifts={calendar} />
      </div>
      {editing && (
        <EditShiftDialog
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={loadShifts}
        />
      )}
    </div>
  );
}
