"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, User } from "lucide-react";
import {
  formatTimeAgo,
  loadNotificationRows,
  type NotificationRow,
} from "@/lib/notifications/queries";

export default function RecentActivity() {
  const [items, setItems] = useState<NotificationRow[] | null>(null);

  useEffect(() => {
    loadNotificationRows()
      .then((rows) => setItems(rows.slice(0, 4)))
      .catch(() => setItems([]));
  }, []);

  return (
    <section className="min-w-0 rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold leading-5 text-[hsl(var(--dark-blue))]">
          RECENT ACTIVITY
        </h2>

        <Link
          href="/notifications"
          className="shrink-0 text-xs font-semibold text-[#0050D3] underline transition-colors hover:text-[#003FA7]"
        >
          View All
        </Link>
      </div>

      {items === null && <p className="text-xs text-neutral-600">Loading...</p>}
      {items?.length === 0 && (
        <p className="text-xs text-neutral-600">No activity yet.</p>
      )}

      <div className="grid grid-cols-1 gap-4">
        {(items ?? []).map((item) => {
          const isShift = item.category === "shift";
          const Icon = isShift ? Calendar : User;

          return (
            <div
              key={item.id}
              className="flex min-h-[48px] min-w-0 items-center gap-3"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isShift
                    ? "bg-[#E5F8EC] text-[#15803D]"
                    : "bg-[#FEF3E6] text-[#B45309]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>

              <div className="min-w-0 break-words">
                <p
                  className={`text-xs font-bold uppercase leading-4 ${
                    isShift ? "text-[#15803D]" : "text-[hsl(var(--dark-blue))]"
                  }`}
                >
                  {item.title}
                </p>
                {item.body && (
                  <p className="text-xs font-medium leading-4 text-[hsl(var(--dark-blue))]">
                    {item.body}
                  </p>
                )}
                <p className="text-[11px] leading-4 text-neutral-600">
                  {formatTimeAgo(item.created_at)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
