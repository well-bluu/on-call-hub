"use client";

import {useCallback, useEffect, useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {dayKey, fmtLongDate, manilaToday} from "@/lib/shifts/format";
import {
	groupByTab,
	loadMyShifts,
	respondToOffer,
	type MyShift,
} from "@/lib/shifts/my-offers";

import Link from "next/link";
import {Pause, Play} from "lucide-react";
import dashboardBanner1 from "@/components/assets/images/dashboard-banner-1.png";
import dashboardBanner2 from "@/components/assets/images/dashboard-banner-2.png";
import dashboardBanner3 from "@/components/assets/images/dashboard-banner-3.png";
import WorkerSummary from "@/components/workerSummary";
import RecentActivity from "@/components/worker-activity";
import {ConfirmDialog} from "@/components/confirm-dialog";

const HERO_SLIDES = [
	{
		subtitle: "Here's your overview for today.",
		image: dashboardBanner1,
	},

	{
		subtitle: "Check your shifts for this week.",
		image: dashboardBanner2,
	},

	{
		subtitle: "Review your pending shift offers.",
		image: dashboardBanner3,
	},
];

const SLIDE_INTERVAL_MS = 5000;

const WEEK_LABELS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const weekday = (d: Date) =>
	d.toLocaleDateString("en-US", {timeZone: "Asia/Manila", weekday: "long"}).toUpperCase();

/** Dots for days this week that have an accepted shift. */
function weekDaysWithShifts(shifts: MyShift[], now: Date) {
	const today = manilaToday(now);
	const weekStart = new Date(
		today.getFullYear(),
		today.getMonth(),
		today.getDate() - today.getDay(),
	);
	const days = new Set(
		shifts.filter((s) => s.status === "accepted").map((s) => s.date),
	);
	return WEEK_LABELS.map((label, i) => {
		const d = new Date(weekStart);
		d.setDate(d.getDate() + i);
		return {label, hasShift: days.has(dayKey(d))};
	});
}

function toRequestCard(s: MyShift) {
	const d = new Date(s.startsAt);
	return {
		id: s.assignmentId,
		month: d.toLocaleDateString("en-US", {timeZone: "Asia/Manila", month: "long"}).toUpperCase(),
		date: d.toLocaleDateString("en-US", {timeZone: "Asia/Manila", day: "numeric"}),
		day: weekday(d),
		time: s.time,
		task: s.task,
	};
}

function toUpcomingRow(s: MyShift) {
	const d = new Date(s.startsAt);
	return {
		id: s.assignmentId,
		date: fmtLongDate(d),
		day: weekday(d),
		time: s.time,
		task: s.task,
		status: "ACCEPTED",
	};
}

const STATUS_STYLES: Record<string, string> = {
	ACCEPTED: "text-[#15803D] bg-[#E3F4E6]",
	PENDING: "text-[#B45309] bg-[#FEF3E6]",
};

function StatusBadge({status}: {status: string}) {
	return (
		<span
			className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
				STATUS_STYLES[status] ?? "text-neutral-500 bg-neutral-100"
			}`}>
			{status}
		</span>
	);
}

export default function DashboardPage() {
	const [slideIndex, setSlideIndex] = useState(0);
	const [paused, setPaused] = useState(false);
	const [workerName, setWorkerName] = useState("");
	const [weekDays, setWeekDays] = useState(
		WEEK_LABELS.map((label) => ({label, hasShift: false})),
	);
	const [shiftRequests, setShiftRequests] = useState<
		ReturnType<typeof toRequestCard>[]
	>([]);
	const [upcomingShifts, setUpcomingShifts] = useState<
		ReturnType<typeof toUpcomingRow>[]
	>([]);
	const [message, setMessage] = useState("");
	const [busyId, setBusyId] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [declining, setDeclining] = useState<string | null>(null);

	useEffect(() => {
		if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
			return;
		const timer = setInterval(
			() => setSlideIndex((index) => (index + 1) % HERO_SLIDES.length),
			SLIDE_INTERVAL_MS,
		);

		return () => clearInterval(timer);
	}, [paused]);

	const load = useCallback(async () => {
		try {
			const shifts = await loadMyShifts();
			const now = new Date();
			const tabs = groupByTab(shifts, now.getTime());
			setWeekDays(weekDaysWithShifts(shifts, now));
			setShiftRequests(tabs.requests.map(toRequestCard));
			setUpcomingShifts(tabs.upcoming.slice(0, 3).map(toUpcomingRow));
		} catch {
			setMessage("Could not load your shifts. Please refresh the page.");
		}
		setLoading(false);
	}, []);

	useEffect(() => {
		void load();

		const supabase = createClient();
		void supabase.auth.getUser().then(async ({data: {user}}) => {
			if (!user) return;
			const {data} = await supabase
				.from("profiles")
				.select("first_name")
				.eq("id", user.id)
				.maybeSingle();
			setWorkerName((data?.first_name ?? "").toUpperCase());
		});
	}, [load]);

	const respond = async (
		assignmentId: string,
		action: "accept" | "decline",
	) => {
		setBusyId(assignmentId);
		setMessage(await respondToOffer(assignmentId, action));
		await load();
		setBusyId(null);
	};

	const slide = HERO_SLIDES[slideIndex];

	return (
		<div className="grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
			{/* Left side */}
			<div className="flex min-w-0 flex-col gap-4 sm:gap-6">
				{/* Hero carousel */}
				<div
					className="relative min-h-[200px] overflow-hidden rounded-2xl border border-[#D9D9D9] bg-gradient-to-br from-sky-300 to-sky-100 bg-cover bg-[position:75%_center] bg-no-repeat p-5 shadow-md transition-[background-image] sm:min-h-[230px] sm:bg-[length:110%] sm:bg-[position:20%_10%] sm:p-8"
					style={{backgroundImage: `url(${slide.image.src})`}}>
					<div className="max-w-sm">
						<h1 className="text-2xl font-extrabold leading-tight tracking-tight text-[hsl(var(--dark-blue))] sm:text-3xl">
							GOOD DAY,
							<br />
							{workerName}
						</h1>

						<p className="mt-3 text-sm text-[hsl(var(--dark-blue))]">
							{slide.subtitle}
						</p>
					</div>

					{/* Carousel controls */}
					<div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 sm:bottom-5">
						{HERO_SLIDES.map((_, index) => (
							<button
								key={index}
								type="button"
								aria-label={`Go to slide ${index + 1}`}
								aria-pressed={index === slideIndex}
								onClick={() => setSlideIndex(index)}
								className={`h-3 w-3 rounded-full transition-colors ${
									index === slideIndex ? "bg-[#0050D3]" : "bg-[#0050D3]/40"
								}`}
							/>
						))}
						<button
							type="button"
							onClick={() => setPaused((p) => !p)}
							aria-label={paused ? "Play slideshow" : "Pause slideshow"}
							className="flex size-8 items-center justify-center rounded-full bg-white/80 text-[hsl(var(--dark-blue))]">
							{paused ? (
								<Play className="size-4" aria-hidden />
							) : (
								<Pause className="size-4" aria-hidden />
							)}
						</button>
					</div>
				</div>

				{/* This week */}
				<div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-6">
					<div className="mb-4 flex items-center justify-between">
						<h2 className="text-[16px] font-bold text-[hsl(var(--dark-blue))]">
							THIS WEEK
						</h2>
					</div>

					<div className="grid grid-cols-7 gap-1.5 sm:gap-3">
						{weekDays.map((day) => (
							<div
								key={day.label}
								className={`h-14 min-w-0 rounded-md border p-1 text-xs font-bold text-[hsl(var(--dark-blue))] sm:h-16 sm:p-1.5 sm:text-xs ${
									day.hasShift
										? "border-[#0050D3] bg-[#C9DAF8]"
										: "border-[#D9D9D9] bg-[#F5F5F5]"
								}`}>
								{day.label}
							</div>
						))}
					</div>
				</div>

				{/* Shift OFFERS */}
				<div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-6">
					<div className="mb-4 flex items-center justify-between">
						<h2 className="text-[16px] font-bold text-[hsl(var(--dark-blue))]">
							SHIFT OFFERS
						</h2>

						<Link
							href="/my_shift"
							className="text-xs font-semibold text-[#0050D3] underline">
							View All
						</Link>
					</div>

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

					{message && (
						<p
							role="status"
							className="mb-3 text-xs font-semibold text-[hsl(var(--dark-blue))]">
							{message}
						</p>
					)}

					<div className="flex flex-col gap-3">
						{shiftRequests.length === 0 && (
							<p className="text-sm text-neutral-600">
								{loading ? "Loading..." : "No pending shift offers."}
							</p>
						)}

						{shiftRequests.map((request) => (
							<div
								key={request.id}
								className="flex items-start gap-3 lg:items-center">
								{/* Date */}
								<div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-border text-[hsl(var(--dark-blue))]">
									<span className="text-xs font-bold leading-none">
										{request.month}
									</span>

									<span className="text-lg font-extrabold leading-tight">
										{request.date}
									</span>
								</div>

								{/* Shift details */}
								<div className="flex min-w-0 flex-1 flex-col gap-3 rounded-lg border border-border px-3 py-3 sm:px-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-4 lg:py-2">
									<div className="text-xs font-bold leading-snug text-[hsl(var(--dark-blue))]">
										<p>{request.day}</p>
										<p>{request.time}</p>
									</div>

									<p className="min-w-0 break-words text-xs font-bold text-[hsl(var(--dark-blue))] lg:flex-1 lg:text-center">
										{request.task}
									</p>

									<div className="flex gap-2">
										<button
											type="button"
											disabled={busyId === request.id}
											onClick={() => respond(request.id, "accept")}
											className="min-h-11 flex-1 rounded-lg bg-[#0050D3] px-5 text-sm font-bold text-white transition-colors hover:bg-[#003FA7] disabled:opacity-50 lg:flex-none">
											Accept
										</button>

										<button
											type="button"
											disabled={busyId === request.id}
											onClick={() => setDeclining(request.id)}
											className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 lg:flex-none">
											Decline
										</button>
									</div>
								</div>
							</div>
						))}
					</div>
				</div>

				{/* Upcoming shifts */}
				<div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-6">
					<div className="mb-4 flex items-center justify-between">
						<h2 className="text-[16px] font-bold text-[hsl(var(--dark-blue))]">
							UPCOMING SHIFTS
						</h2>

						<Link
							href="/my_shift"
							className="text-xs font-semibold text-[#0050D3] underline">
							View All
						</Link>
					</div>

					{upcomingShifts.length === 0 && (
						<p className="text-sm text-neutral-600">No upcoming shifts.</p>
					)}

					{/* Mobile cards */}
					<div className="flex flex-col gap-3 lg:hidden">
						{upcomingShifts.map((shift) => (
							<div
								key={shift.id}
								className="rounded-lg border border-border p-3 text-xs text-[hsl(var(--dark-blue))]">
								<div className="flex items-center justify-between gap-2">
									<span className="font-bold">{shift.date}</span>
									<StatusBadge status={shift.status} />
								</div>

								<p className="mt-1.5 font-semibold">
									{shift.day} • {shift.time}
								</p>

								<p className="mt-1 font-bold">{shift.task}</p>
							</div>
						))}
					</div>

					{/* Desktop rows */}
					<div className="hidden lg:block">
						<div className="grid grid-cols-5 gap-1 px-3 pb-2 text-center text-xs font-semibold text-[hsl(var(--dark-blue))]">
							<span>DATE</span>
							<span>DAY</span>
							<span>TIME</span>
							<span>TASK</span>
							<span>STATUS</span>
						</div>

						<div className="flex flex-col gap-3">
							{upcomingShifts.map((shift) => (
								<div
									key={shift.id}
									className="grid grid-cols-5 items-center gap-1 rounded-lg border border-border px-3 py-2 text-center text-xs font-bold text-[hsl(var(--dark-blue))]">
									<span className="min-w-0 break-words">{shift.date}</span>

									<span className="min-w-0 break-words">{shift.day}</span>

									<span className="min-w-0 break-words">{shift.time}</span>

									<span className="min-w-0 break-words">{shift.task}</span>

									<span className="min-w-0">
										<StatusBadge status={shift.status} />
									</span>
								</div>
							))}
						</div>
					</div>
				</div>
			</div>

			{/* Worker Summary & Recent Activity */}
			<div className="grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:grid-cols-1">
				<WorkerSummary />
				<RecentActivity />
			</div>
		</div>
	);
}
