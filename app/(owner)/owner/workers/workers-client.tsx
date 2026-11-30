"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import type { StaticImageData } from "next/image";

import bannerImage from "@/components/assets/images/workerBanner.png";
import { createClient } from "@/lib/supabase/client";
import { createWorker } from "./actions";
import {
  formatTimeAgo,
  loadNotificationRows,
} from "@/lib/notifications/queries";
import {
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Cross,
  RotateCcw,
  SquarePen,
  UserMinus,
  User,
} from "lucide-react";

// ==========================================
// WORKER AND ACTIVITY TYPES
// ==========================================

type WorkerStatus = "Active" | "Inactive";

interface Worker {
  localOnly?: boolean;
  id: string;
  employeeNumber: number | null;
  firstName: string;
  lastName: string;
  contact: string;
  status: WorkerStatus;
}

function workerName(worker: Worker) {
  return (
    [worker.firstName, worker.lastName].filter(Boolean).join(" ") ||
    "Unnamed Worker"
  );
}

interface Activity {
  id: string;
  title: string;
  description: string;
  time: string;
  tone: "green" | "orange";
}

type SummaryItem = {
  icon: typeof CheckCircle2;
  value: string;
  label: string;
  webLabel: string;
  box: string;
  iconColor: string;
};

// ==========================================
// WORKER SUMMARY CARD DEFINITIONS
// Same definitions as the Owner Dashboard
// ==========================================

const WORKER_SUMMARY: Omit<SummaryItem, "value">[] = [
  {
    icon: CalendarCheck,
    label: "ACTIVE",
    webLabel: "ACTIVE",
    box: "bg-[#E7F0FF] border-[#0050D3]",
    iconColor: "text-[#0050D3]",
  },
  {
    icon: Cross,
    label: "INACTIVE",
    webLabel: "INACTIVE",
    box: "bg-[#FCE5E5] border-[#FF0000]",
    iconColor: "text-[#FF0000]",
  },
];

// ==========================================
// SHARED STYLES
// ==========================================

const card =
  "rounded-xl border border-[#D9D9D9] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]";

const navy = "text-[hsl(var(--dark-blue))]";

const inputClass =
  "h-10 w-full min-w-0 rounded-xl bg-[#E6EEFC] px-4 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-700";

// ==========================================
// WORKERS PAGE BANNER
// ==========================================

function Banner({ image }: { image: StaticImageData }) {
  return (
    <section
      className={`worker-banner relative flex min-h-[145px] items-center overflow-hidden px-5 py-5 sm:min-h-[165px] sm:px-8 lg:min-h-[175px] ${card}`}
      style={{
        backgroundImage: `
          linear-gradient(
            90deg,
            rgba(255,255,255,0.96) 0%,
            rgba(255,255,255,0.94) 25%,
            rgba(255,255,255,0.88) 35%,
            rgba(255,255,255,0.74) 45%,
            rgba(255,255,255,0.54) 55%,
            rgba(255,255,255,0.32) 65%,
            rgba(255,255,255,0.14) 75%,
            rgba(255,255,255,0.04) 85%,
            rgba(255,255,255,0) 100%
          ),
          url(${image.src})
        `,
        backgroundSize: "100% 100%, cover",
        backgroundPosition: "center, center",
        backgroundRepeat: "no-repeat, no-repeat",
      }}
    >
      <div className="relative z-10 max-w-[70%] sm:max-w-sm">
        <h1
          className={`text-2xl font-extrabold uppercase leading-tight sm:text-3xl lg:text-4xl ${navy}`}
        >
          Workers
        </h1>

        <p
          className={`mt-2 text-xs font-medium leading-relaxed sm:text-sm ${navy}`}
        >
          Keep track of your team and manage worker{" "}
          <span className="sm:hidden">
            details <br />
          </span>
          <span className="hidden sm:inline">
            <br />
            details{" "}
          </span>
          from one place.
        </p>
      </div>
    </section>
  );
}

// ==========================================
// WORKER SUMMARY
// ==========================================

function WorkerSummary({
  active,
  inactive,
}: {
  active: number;
  inactive: number;
}) {
  const summary: SummaryItem[] = [
    { ...WORKER_SUMMARY[0], value: String(active) },
    { ...WORKER_SUMMARY[1], value: String(inactive) },
  ];

  return (
    <section className="rounded-xl border border-border bg-white p-4 shadow-[0_2px_6px_rgba(0,0,0,0.12)] sm:p-5">
      <h3 className="mb-4 text-left text-[15px] font-bold text-[hsl(var(--dark-blue))] sm:text-[16px] lg:text-center lg:text-sm lg:tracking-wide">
        WORKER SUMMARY
      </h3>

      {/* MOBILE AND TABLET VIEW */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:hidden">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-[22px] border-[0.75px] px-1 py-2 ${item.box}`}
            >
              <Icon
                className={`h-6 w-6 shrink-0 sm:h-8 sm:w-8 ${item.iconColor}`}
                strokeWidth={2.2}
              />

              <p className="mt-1 text-lg font-extrabold leading-none text-[hsl(var(--dark-blue))] sm:text-2xl">
                {item.value}
              </p>

              <p className="mt-1 text-center text-[8px] font-extrabold leading-tight text-[hsl(var(--dark-blue))] sm:text-xs">
                {item.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* DESKTOP VIEW */}
      <div className="hidden grid-cols-2 gap-4 lg:grid">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className={`flex h-[88px] min-w-0 flex-col items-center justify-center rounded-xl border ${item.box}`}
            >
              <Icon
                className={`mb-1 h-7 w-7 shrink-0 ${item.iconColor}`}
                strokeWidth={2.2}
              />

              <span className="text-xl font-bold leading-none text-[hsl(var(--dark-blue))]">
                {item.value}
              </span>

              <span className="mt-1 text-center text-xs font-bold text-[hsl(var(--dark-blue))]">
                {item.webLabel}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ==========================================
// RECENT ACTIVITY
// ==========================================

function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <section className={`p-4 sm:p-5 ${card}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className={`text-[15px] font-bold uppercase sm:text-base ${navy}`}>
          Recent Activity
        </h2>

        <Link
          href="/owner/notifications"
          className="shrink-0 text-xs font-semibold text-blue-700 underline sm:text-xs"
        >
          View All
        </Link>
      </div>

      <ul className="flex flex-col gap-4 sm:gap-5">
        {items.map((activity) => {
          const isGreen = activity.tone === "green";
          const Icon = isGreen ? Calendar : User;

          return (
            <li key={activity.id} className="flex min-w-0 items-start gap-3">
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg sm:size-10 ${
                  isGreen
                    ? "bg-[#E2F3E6] text-green-800"
                    : "bg-orange-50 text-orange-400"
                }`}
              >
                <Icon
                  className="size-5 sm:size-6"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </div>

              <div className="min-w-0 leading-tight">
                <p
                  className={`truncate text-xs font-bold uppercase ${
                    isGreen ? "text-green-800" : navy
                  }`}
                >
                  {activity.title}
                </p>

                <p className="text-xs font-semibold text-slate-900">
                  {activity.description}
                </p>

                <p className="mt-1 text-xs text-neutral-600">{activity.time}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ==========================================
// PERSONAL INFORMATION FORM TYPES
// ==========================================

const EMPTY_FORM = {
  fullName: "",
  phone: "",
  email: "",
};

type FormState = typeof EMPTY_FORM;

// ==========================================
// FORM FIELD
// ==========================================

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label
        htmlFor={htmlFor}
        className={`text-sm font-bold uppercase sm:text-base ${navy}`}
      >
        {label}
      </label>

      {children}
    </div>
  );
}

// ==========================================
// PERSONAL INFORMATION FORM
// ==========================================

function PersonalInformationForm({
  onAdd,
}: {
  onAdd: (form: FormState) => Promise<boolean>;
}) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const set =
    (key: keyof FormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((previous) => ({
        ...previous,
        [key]: event.target.value,
      }));
    };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (sending || !form.fullName.trim()) return;
    setSending(true);
    setSubmitError("");
    try {
      if (await onAdd(form))
        setForm((current) => (current === form ? EMPTY_FORM : current));
    } catch {
      setSubmitError(
        "Could not confirm the invitation. Refresh the worker list before trying again.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className={`flex flex-col p-4 sm:p-6 ${card}`}>
      <h2
        className={`px-1 pt-1 text-lg font-bold uppercase sm:text-xl ${navy}`}
      >
        Personal Information
      </h2>

      <div className="mt-5 grid min-w-0 grid-cols-1 gap-x-8 gap-y-5 px-1 sm:mt-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-6 lg:gap-x-11">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <Field label="Full Name" htmlFor="worker-name">
            <input
              id="worker-name"
              className={inputClass}
              value={form.fullName}
              onChange={set("fullName")}
              required
            />
          </Field>
        </div>

        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <Field label="Phone Number" htmlFor="worker-phone">
            <input
              id="worker-phone"
              className={inputClass}
              type="tel"
              value={form.phone}
              onChange={set("phone")}
            />
          </Field>

          <Field label="Email Address" htmlFor="worker-email">
            <input
              id="worker-email"
              className={inputClass}
              type="email"
              value={form.email}
              onChange={set("email")}
            />
          </Field>
        </div>
      </div>

      <div className="mt-6 flex justify-end px-1 sm:mt-auto sm:pt-7">
        <button
          type="submit"
          disabled={sending}
          className="h-10 w-full rounded-lg border-2 border-blue-700 bg-white px-6 text-sm font-bold uppercase text-blue-700 transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:w-auto sm:text-base"
        >
          {sending ? "Sending invitation…" : "Add Worker"}
        </button>
      </div>
      {submitError && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {submitError}
        </p>
      )}
    </form>
  );
}

// ==========================================
// WORKERS TABLE + MOBILE CARD VIEW
// ==========================================

function WorkerDialog({
  worker,
  mode,
  onClose,
  onUpdated,
}: {
  worker: Worker;
  mode: "edit" | "deactivate" | "reactivate";
  onClose: () => void;
  onUpdated: (worker: Worker) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editing = mode === "edit";

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes = editing
      ? {
          first_name: String(form.get("firstName")).trim(),
          last_name: String(form.get("lastName")).trim(),
          phone_number: String(form.get("phone")).trim() || null,
        }
      : { account_status: mode === "reactivate" ? "active" : "inactive" };
    if (editing && !changes.first_name) {
      setError("Enter a first name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { data, error } = await createClient()
        .from("profiles")
        .update(changes)
        .eq("id", worker.id)
        .select("first_name,last_name,phone_number,account_status")
        .single();
      if (error) throw error;
      onUpdated({
        ...worker,
        firstName: data.first_name,
        lastName: data.last_name,
        contact: data.phone_number ?? "",
        status: data.account_status === "active" ? "Active" : "Inactive",
      });
      onClose();
    } catch {
      setError(
        "Could not save this change. Refresh the worker list and try again.",
      );
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="worker-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      className="m-auto w-96 max-w-[95vw] rounded-xl p-6 backdrop:bg-black/40"
    >
      <form onSubmit={submit} className="grid gap-4">
        <h2 id="worker-dialog-title" className="text-lg font-bold">
          {editing
            ? "Edit"
            : mode === "reactivate"
              ? "Reactivate"
              : "Deactivate"}{" "}
          {workerName(worker)}
        </h2>
        {editing ? (
          <>
            <label>
              First name
              <input
                className={inputClass}
                name="firstName"
                required
                defaultValue={worker.firstName}
              />
            </label>
            <label>
              Last name
              <input
                className={inputClass}
                name="lastName"
                defaultValue={worker.lastName}
              />
            </label>
            <label>
              Phone number
              <input
                className={inputClass}
                name="phone"
                type="tel"
                defaultValue={worker.contact}
              />
            </label>
          </>
        ) : (
          <p>
            {mode === "reactivate"
              ? "They can sign in again and will start receiving new shift offers."
              : "This worker will lose sign-in access and stop receiving new shift offers. Their past shifts will stay on record."}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-4">
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`min-h-11 rounded-lg px-4 font-bold text-white disabled:opacity-50 ${editing || mode === "reactivate" ? "bg-[#0050D3]" : "bg-red-700"}`}
          >
            {editing
              ? "Save changes"
              : mode === "reactivate"
                ? "Reactivate"
                : "Deactivate"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function WorkersTable({
  workers,
  onUpdated,
  onDiscard,
  actionStyle = "outline",
}: {
  workers: Worker[];
  onUpdated: (worker: Worker) => void;
  onDiscard: (id: string) => void;
  actionStyle?: "outline" | "solid";
}) {
  const [selection, setSelection] = useState<{
    worker: Worker;
    mode: "edit" | "deactivate" | "reactivate";
  } | null>(null);
  const editClass =
    actionStyle === "solid"
      ? "bg-blue-600 text-white hover:bg-blue-700"
      : "border border-blue-600 bg-blue-50 text-blue-600 hover:bg-blue-100";

  const deleteClass =
    actionStyle === "solid"
      ? "bg-red-600 text-white hover:bg-red-700"
      : "border border-red-500 bg-red-50 text-red-500 hover:bg-red-100";

  return (
    <section className={`min-w-0 overflow-hidden ${card}`}>
      <div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <h2 className={`text-base font-bold uppercase sm:text-lg ${navy}`}>
          Workers List
        </h2>

        <span className="text-xs font-semibold text-slate-600">
          {workers.length} {workers.length === 1 ? "Worker" : "Workers"}
        </span>
      </div>

      {/* MOBILE CARD VIEW */}
      <div className="flex flex-col gap-3 px-4 pb-4 md:hidden">
        {workers.length === 0 && (
          <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
            No workers yet.
          </p>
        )}

        {workers.map((worker) => (
          <article
            key={worker.id}
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <User className="size-5" strokeWidth={1.75} aria-hidden />
                </span>

                <div className="min-w-0">
                  <p className={`truncate text-sm font-bold ${navy}`}>
                    <Link
                      href={`/owner/workers/${worker.id}`}
                      className="hover:underline"
                    >
                      {workerName(worker)}
                    </Link>
                  </p>

                  <p className="mt-0.5 text-xs text-slate-600">
                    {worker.employeeNumber !== null
                      ? `Employee ID ${worker.employeeNumber}`
                      : "No employee ID yet"}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${
                  worker.status === "Active"
                    ? "bg-[#E2F3E6] text-green-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {worker.status}
              </span>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase text-slate-600">
                  Contact
                </p>

                <p className="mt-1 truncate text-xs font-semibold text-slate-800">
                  {worker.contact || "—"}
                </p>
              </div>
            </div>

            <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={worker.localOnly}
                onClick={() => setSelection({ worker, mode: "edit" })}
                aria-label={`Edit ${workerName(worker)}`}
                className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${editClass}`}
              >
                <SquarePen className="size-4" strokeWidth={1.75} aria-hidden />
              </button>

              {worker.status === "Inactive" ? (
                <button
                  type="button"
                  onClick={() => setSelection({ worker, mode: "reactivate" })}
                  aria-label={`Reactivate ${workerName(worker)}`}
                  className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${editClass}`}
                >
                  <RotateCcw
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    worker.localOnly
                      ? onDiscard(worker.id)
                      : setSelection({ worker, mode: "deactivate" })
                  }
                  aria-label={`${worker.localOnly ? "Remove" : "Deactivate"} ${workerName(worker)}`}
                  className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${deleteClass}`}
                >
                  <UserMinus
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* TABLE VIEW FOR TABLET AND DESKTOP */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[700px] table-fixed">
          <colgroup>
            <col className="w-[8%]" />
            <col className="w-[30%]" />
            <col className="w-[24%]" />
            <col className="w-[20%]" />
            <col className="w-[18%]" />
          </colgroup>

          <thead
            className={`bg-[#E6EEFC] text-sm uppercase sm:text-base ${navy}`}
          >
            <tr className="h-16 border-b-[3px] border-slate-300/70">
              <th scope="col" className="font-bold">
                #
              </th>
              <th scope="col" className="pl-6 text-left font-bold">
                Worker Name
              </th>
              <th scope="col" className="font-bold">
                Contact
              </th>
              <th scope="col" className="font-bold">
                Status
              </th>
              <th scope="col" className="font-bold">
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            {workers.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="h-24 text-center text-sm text-slate-600"
                >
                  No workers yet.
                </td>
              </tr>
            )}

            {workers.map((worker, index) => (
              <tr
                key={worker.id}
                className="h-20 text-center uppercase text-slate-900"
              >
                <td className="text-xs font-bold">{index + 1}</td>

                <td className="pl-6 text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                      <User className="size-5" strokeWidth={1.75} aria-hidden />
                    </span>

                    <span className="truncate text-xs font-bold">
                      <Link
                        href={`/owner/workers/${worker.id}`}
                        className="hover:underline"
                      >
                        {workerName(worker)}
                      </Link>
                    </span>
                  </div>
                </td>

                <td className="truncate px-2 text-xs font-bold">
                  {worker.contact}
                </td>

                <td>
                  <span
                    className={`inline-block rounded-lg px-3 py-1.5 text-xs font-bold ${
                      worker.status === "Active"
                        ? "bg-[#E2F3E6] text-green-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {worker.status}
                  </span>
                </td>

                <td>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={worker.localOnly}
                      onClick={() => setSelection({ worker, mode: "edit" })}
                      aria-label={`Edit ${workerName(worker)}`}
                      className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${editClass}`}
                    >
                      <SquarePen
                        className="size-4"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                    </button>

                    {worker.status === "Inactive" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSelection({ worker, mode: "reactivate" })
                        }
                        aria-label={`Reactivate ${workerName(worker)}`}
                        className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${editClass}`}
                      >
                        <RotateCcw
                          className="size-4"
                          strokeWidth={1.75}
                          aria-hidden
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          worker.localOnly
                            ? onDiscard(worker.id)
                            : setSelection({ worker, mode: "deactivate" })
                        }
                        aria-label={`${worker.localOnly ? "Remove" : "Deactivate"} ${workerName(worker)}`}
                        className={`flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${deleteClass}`}
                      >
                        <UserMinus
                          className="size-4"
                          strokeWidth={1.75}
                          aria-hidden
                        />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selection && (
        <WorkerDialog
          {...selection}
          onClose={() => setSelection(null)}
          onUpdated={onUpdated}
        />
      )}
    </section>
  );
}

// ==========================================
// OWNER'S WORKERS PAGE
// ==========================================

export default function OwnerWorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const [activities, setActivities] = useState<Activity[]>([]);

  useEffect(() => {
    loadNotificationRows()
      .then((rows) =>
        setActivities(
          rows.slice(0, 4).map((row) => ({
            id: row.id,
            title: row.title,
            description: row.body ?? "",
            time: formatTimeAgo(row.created_at),
            tone: row.kind === "worker_accepted" ? "green" : "orange",
          })),
        ),
      )
      .catch(() => setActivities([]));
  }, []);

  const [message, setMessage] = useState("");

  const loadWorkers = useCallback(async () => {
    try {
      const { data, error } = await createClient().rpc("list_workers");
      if (error) throw error;
      setWorkers(
        data.map((row) => ({
          id: row.id,
          employeeNumber: row.employee_number,
          firstName: row.first_name,
          lastName: row.last_name,
          contact: row.phone_number ?? "",
          status: row.account_status === "active" ? "Active" : "Inactive",
        })),
      );
    } catch {
      setMessage("Could not load workers. Please refresh the page.");
    } finally {
      setLoadingWorkers(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkers();
  }, [loadWorkers]);

  const addWorker = async (form: FormState): Promise<boolean> => {
    const email = form.email.trim();
    if (!email) {
      setMessage(
        "Enter the worker's email address so we can send the invitation.",
      );
      return false;
    }
    setMessage("");
    const result = await createWorker({
      email,
      fullName: form.fullName,
      phone: form.phone.trim() || undefined,
    });
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setMessage(`Invitation sent to ${email}.`);
    await loadWorkers();
    return true;
  };

  const activeWorkers = workers.filter(
    (worker) => worker.status === "Active",
  ).length;

  const inactiveWorkers = workers.filter(
    (worker) => worker.status === "Inactive",
  ).length;

  return (
    <div className="flex min-w-0 flex-col gap-6 sm:gap-8 lg:gap-10">
      <div className="grid min-w-0 grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_17.75rem] lg:gap-6">
        {/* LEFT COLUMN */}
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <Banner image={bannerImage} />

          {/* MOBILE WORKER SUMMARY */}
          <div className="lg:hidden">
            <WorkerSummary active={activeWorkers} inactive={inactiveWorkers} />
          </div>

          {loadingWorkers && (
            <p className="text-center text-xs text-slate-600">
              Loading workers...
            </p>
          )}

          {message && (
            <p
              role="status"
              className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-[hsl(var(--dark-blue))]"
            >
              {message}
            </p>
          )}

          <PersonalInformationForm onAdd={addWorker} />

          {/* MOBILE RECENT ACTIVITY */}
          <div className="lg:hidden">
            <RecentActivity items={activities} />
          </div>
        </div>

        {/* RIGHT COLUMN - DESKTOP */}
        <aside className="hidden min-w-0 flex-col gap-6 lg:flex">
          <WorkerSummary active={activeWorkers} inactive={inactiveWorkers} />

          <RecentActivity items={activities} />
        </aside>
      </div>

      {/* WORKERS LIST */}
      <WorkersTable
        workers={workers}
        onDiscard={(id) =>
          setWorkers((previous) =>
            previous.filter((worker) => worker.id !== id),
          )
        }
        onUpdated={(updated) =>
          setWorkers((previous) =>
            previous.map((worker) =>
              worker.id === updated.id ? updated : worker,
            ),
          )
        }
        actionStyle="outline"
      />
    </div>
  );
}
