"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import bannerImage from "@/components/assets/images/my-shifts.png";
import { ConfirmDialog } from "@/components/confirm-dialog";
import WorkerSummary from "@/components/workerSummary";
import Banner from "./ShiftBanner";
import RecentActivity from "@/components/worker-activity";
import {
  groupByTab,
  loadMyShifts,
  respondToOffer,
  type MyShift,
  type OfferStatus,
  type OfferTab,
} from "@/lib/shifts/my-offers";
import {
  loadMyPendingCancellationIds,
  requestCancellation,
} from "@/lib/cancellations/queries";

type TabKey = OfferTab;
type ShiftStatus = OfferStatus;
type Shift = MyShift;

const TABS: { key: TabKey; label: string }[] = [
  { key: "upcoming", label: "UPCOMING SHIFTS" },
  { key: "requests", label: "SHIFT REQUESTS" },
  { key: "past", label: "PAST SHIFTS" },
  { key: "cancelled", label: "CANCELLED SHIFTS" },
];

const STATUS_STYLES: Record<ShiftStatus, { label: string; pill: string }> = {
  accepted: {
    label: "ACCEPTED",
    pill: "bg-[#E5F8EC] text-[#15803D]",
  },
  pending: {
    label: "PENDING",
    pill: "bg-[#FEF3E6] text-[#B45309]",
  },
  declined: {
    label: "DECLINED",
    pill: "bg-[#EEEEEE] text-[#6B7280]",
  },
  expired: {
    label: "EXPIRED",
    pill: "bg-[#EEEEEE] text-[#6B7280]",
  },
  cancelled: {
    label: "CANCELLED",
    pill: "bg-[#FBDEDE] text-[#FF0000]",
  },
};

function parseDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(iso: string) {
  return parseDate(iso)
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
}

function formatWeekday(iso: string) {
  return parseDate(iso)
    .toLocaleDateString("en-US", { weekday: "long" })
    .toUpperCase();
}

function StatusPill({ status }: { status: ShiftStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className={`inline-block max-w-full whitespace-normal break-words rounded-full px-1.5 py-1 text-[10px] font-bold ${s.pill}`}
    >
      {s.label}
    </span>
  );
}

function OfferActions({
  shift,
  busy,
  onRespond,
}: {
  shift: Shift;
  busy: boolean;
  onRespond: (assignmentId: string, action: "accept" | "decline") => void;
}) {
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-center">
      <button
        type="button"
        disabled={busy}
        onClick={() => onRespond(shift.assignmentId, "accept")}
        className="min-h-11 rounded-lg bg-[#0050D3] px-5 text-sm font-bold text-white hover:bg-[#003FA7] disabled:opacity-50"
      >
        Accept
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onRespond(shift.assignmentId, "decline")}
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        Decline
      </button>
    </div>
  );
}

function CancelShiftButton({
  assignmentId,
  busy,
  onCancel,
}: {
  assignmentId: string;
  busy: boolean;
  onCancel: (assignmentId: string) => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onCancel(assignmentId)}
      className="rounded-full border border-red-500 px-4 py-2 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Cancel Shift
    </button>
  );
}

function CancellationRequested() {
  return (
    <span className="rounded-full bg-[#FEF3E6] px-3 py-2 text-[10px] font-bold text-[#B45309]">
      CANCELLATION REQUESTED
    </span>
  );
}

export default function MyShiftPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("upcoming");
  const [shifts, setShifts] = useState<Record<TabKey, Shift[]>>({
    upcoming: [],
    requests: [],
    past: [],
    cancelled: [],
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingCancellations, setPendingCancellations] = useState<Set<string>>(
    new Set(),
  );
  const [declining, setDeclining] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const firstLoad = useRef(true);

  const load = useCallback(async () => {
    try {
      const [myShifts, pending] = await Promise.all([
        loadMyShifts(),
        loadMyPendingCancellationIds(),
      ]);
      const grouped = groupByTab(myShifts, Date.now());
      setShifts(grouped);
      // The first time the page opens, show offers if there are any.
      if (firstLoad.current) {
        firstLoad.current = false;
        if (grouped.requests.length > 0) setActiveTab("requests");
      }
      setPendingCancellations(pending);
    } catch {
      setMessage("Could not load your shifts. Please refresh the page.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (
    assignmentId: string,
    action: "accept" | "decline",
  ) => {
    setBusyId(assignmentId);
    setMessage("");
    setMessage(await respondToOffer(assignmentId, action));
    await load();
    setBusyId(null);
  };

  // Accept straight away; ask first before declining.
  const ask = (assignmentId: string, action: "accept" | "decline") => {
    if (action === "decline") setDeclining(assignmentId);
    else void respond(assignmentId, "accept");
  };

  const rows = shifts[activeTab];

  const cancelShift = (assignmentId: string) => setCancelling(assignmentId);

  const sendCancel = async (assignmentId: string, reason: string) => {
    setBusyId(assignmentId);
    setMessage("");
    setMessage(await requestCancellation(assignmentId, reason));
    await load();
    setBusyId(null);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
      <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
        {/* Banner */}
        <Banner
          image={bannerImage}
          title={"MY SHIFTS"}
          description={"View and manage your shifts"}
        />

        {declining && (
          <ConfirmDialog
            title="Decline this offer?"
            message="The shift may be offered to another worker. You can't undo this."
            confirmLabel="Decline"
            cancelLabel="Keep offer"
            danger
            onConfirm={() => respond(declining, "decline")}
            onClose={() => setDeclining(null)}
          />
        )}
        {cancelling && (
          <ConfirmDialog
            title="Ask to cancel this shift?"
            message="The owner will review your request. You stay booked until they approve it."
            confirmLabel="Send request"
            cancelLabel="Keep shift"
            textLabel="Reason (the owner will see this)"
            textRequired
            onConfirm={(reason) => sendCancel(cancelling, reason)}
            onClose={() => setCancelling(null)}
          />
        )}

        {message && (
          <p
            role="status"
            className="rounded-lg border border-border bg-white px-4 py-3 text-sm font-semibold text-[hsl(var(--dark-blue))]"
          >
            {message}
          </p>
        )}

        {/* Shifts card */}
        <div className="min-w-0 rounded-xl border border-border bg-white shadow-sm">
          <div className="grid w-full min-w-0 grid-cols-4 border-b border-border">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-pressed={active}
                  className={`
                    min-w-0 whitespace-normal break-words
                    border-b-2 px-1 py-4
                    text-center text-[10px] font-bold leading-4
                    transition-colors sm:text-xs xl:text-sm
                    ${
                      active
                        ? "border-[#0050D3] text-[hsl(var(--dark-blue))]"
                        : "border-transparent text-[hsl(var(--dark-blue))] hover:text-[#0050D3]"
                    }
                  `}
                >
                  {tab.label}
                  {tab.key === "requests" && shifts.requests.length > 0
                    ? ` (${shifts.requests.length})`
                    : ""}
                </button>
              );
            })}
          </div>

          <div className="min-w-0 px-0 pb-4 pt-4 sm:px-5 lg:pt-1">
            {/* Mobile: one card per shift */}
            <div className="flex flex-col gap-3 lg:hidden">
              {rows.length === 0 ? (
                <p className="py-8 text-center text-sm text-neutral-600">
                  {loading ? "Loading..." : "No shifts to show here yet."}
                </p>
              ) : (
                rows.map((shift) => {
                  const canCancel =
                    shift.status === "accepted" &&
                    new Date(shift.startsAt).getTime() > Date.now();
                  const requested = pendingCancellations.has(
                    shift.assignmentId,
                  );

                  return (
                    <div
                      key={shift.assignmentId}
                      className="rounded-lg border border-neutral-300 p-3 text-xs text-[hsl(var(--dark-blue))]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold">{formatDate(shift.date)}</p>
                          <p className="mt-0.5 font-semibold text-neutral-500">
                            {formatWeekday(shift.date)}
                          </p>
                        </div>
                        {shift.status === "pending" ? (
                          <OfferActions
                            shift={shift}
                            busy={busyId === shift.assignmentId}
                            onRespond={ask}
                          />
                        ) : (
                          <StatusPill status={shift.status} />
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-neutral-200 pt-2 font-semibold">
                        <span>{shift.time}</span>
                        <span className="font-bold">{shift.task}</span>
                      </div>
                      {shift.notes && (
                        <p className="mt-2 text-xs text-slate-700">
                          Note: {shift.notes}
                        </p>
                      )}

                      {canCancel && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-200 pt-3">
                          <span className="text-[11px] font-semibold text-neutral-600">
                            Cancellations Policy: please cancel at least 3 hours
                            in advance to avoid penalties.
                          </span>
                          {requested ? (
                            <CancellationRequested />
                          ) : (
                            <CancelShiftButton
                              assignmentId={shift.assignmentId}
                              busy={busyId === shift.assignmentId}
                              onCancel={cancelShift}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {/* Desktop: table layout */}
            <table className="hidden w-full table-fixed border-separate border-spacing-0 text-center text-xs text-[hsl(var(--dark-blue))] lg:table">
              <caption className="sr-only">
                {TABS.find((tab) => tab.key === activeTab)?.label}
              </caption>

              <colgroup>
                <col className="w-1/2" />
                <col className="w-1/2" />
              </colgroup>

              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-10 text-sm text-neutral-600">
                      {loading ? "Loading..." : "No shifts to show here yet."}
                    </td>
                  </tr>
                ) : (
                  rows.map((shift, index) => {
                    const cellStyle =
                      "whitespace-normal break-words border-y border-neutral-300 px-1 py-3 align-middle font-semibold";
                    const canCancel =
                      shift.status === "accepted" &&
                      new Date(shift.startsAt).getTime() > Date.now();
                    const requested = pendingCancellations.has(
                      shift.assignmentId,
                    );

                    return (
                      <Fragment key={shift.assignmentId}>
                        {/* Gap only between shift rows */}
                        {index > 0 && (
                          <tr aria-hidden="true">
                            <td colSpan={2} className="h-3 border-0 p-0" />
                          </tr>
                        )}

                        <>
                          <tr className="transition-colors hover:bg-neutral-50">
                            {/* LEFT COLUMN: Date + Time */}
                            <td
                              className={`${cellStyle} rounded-tl-lg border-l`}
                            >
                              <div className="flex px-3 flex-col items-start gap-3">
                                <span>
                                  {formatDate(shift.date)} ·{" "}
                                  {formatWeekday(shift.date)}
                                </span>
                                <span>{shift.time}</span>
                              </div>
                            </td>

                            {/* RIGHT COLUMN: Status + Task */}
                            <td
                              className={`${cellStyle} rounded-tr-lg border-r`}
                            >
                              <div className="flex flex-col px-3 items-end gap-3">
                                {shift.status === "pending" ? (
                                  <OfferActions
                                    shift={shift}
                                    busy={busyId === shift.assignmentId}
                                    onRespond={ask}
                                  />
                                ) : (
                                  <StatusPill status={shift.status} />
                                )}

                                <span>{shift.task}</span>
                                {shift.notes && (
                                  <span className="text-xs font-normal text-slate-700">
                                    Note: {shift.notes}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* SHIFT ACTIONS */}
                          <tr>
                            <td
                              colSpan={2}
                              className="rounded-b-lg border-x border-b border-neutral-300 px-3 py-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold">
                                  Cancellations Policy: please cancel at least 3
                                  hours in advance to avoid penalties.
                                </span>

                                {canCancel &&
                                  (requested ? (
                                    <CancellationRequested />
                                  ) : (
                                    <CancelShiftButton
                                      assignmentId={shift.assignmentId}
                                      busy={busyId === shift.assignmentId}
                                      onCancel={cancelShift}
                                    />
                                  ))}
                              </div>
                            </td>
                          </tr>
                        </>
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Worker Summary & Recent Activity: side by side on tablets, stacked on xl */}
      <div className="grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:grid-cols-1">
        <WorkerSummary />
        <RecentActivity />
      </div>
    </div>
  );
}
