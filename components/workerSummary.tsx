"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, CircleCheck, CircleX, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Counts = {
  accepted: number;
  upcoming: number;
  pending: number;
  cancelled: number;
};

const BOXES = [
  {
    key: "accepted",
    label: "TOTAL SHIFTS",
    icon: CalendarCheck,
    box: "border-blue-500 bg-blue-50",
    iconColor: "text-blue-600",
  },
  {
    key: "upcoming",
    label: "UPCOMING",
    icon: CircleCheck,
    box: "border-green-500 bg-green-50",
    iconColor: "text-green-700",
  },
  {
    key: "pending",
    label: "PENDING OFFERS",
    icon: Clock,
    box: "border-orange-400 bg-orange-50",
    iconColor: "text-orange-600",
  },
  {
    key: "cancelled",
    label: "CANCELLED",
    icon: CircleX,
    box: "border-red-500 bg-red-50",
    iconColor: "text-red-600",
  },
] as const;

export default function WorkerSummary() {
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("shift_assignments")
        .select("response_status, shift:shifts(starts_at)")
        .eq("worker_id", user.id);
      if (error) return;

      const now = Date.now();
      setCounts({
        accepted: data.filter((row) => row.response_status === "accepted")
          .length,
        upcoming: data.filter(
          (row) =>
            row.response_status === "accepted" &&
            row.shift !== null &&
            new Date(row.shift.starts_at).getTime() > now,
        ).length,
        pending: data.filter((row) => row.response_status === "pending").length,
        cancelled: data.filter((row) => row.response_status === "cancelled")
          .length,
      });
    };
    void load();
  }, []);

  return (
    <section className="w-full rounded-xl border border-gray-300 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-center text-sm font-bold tracking-wide text-[#0B2A4A]">
        WORKER SUMMARY
      </h2>

      <div className="grid grid-cols-2 gap-4">
        {BOXES.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.key}
              className={`flex h-[88px] flex-col items-center justify-center rounded-xl border ${item.box}`}
            >
              <Icon
                className={`mb-1 h-7 w-7 ${item.iconColor}`}
                aria-hidden="true"
              />
              <span className="text-xl font-bold leading-none text-[#0B2A4A]">
                {counts ? counts[item.key] : "-"}
              </span>
              <span className="mt-1 text-[10px] font-bold text-[#0B2A4A]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
