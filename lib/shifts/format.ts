// All shift dates and times are shown in Philippine time (Asia/Manila),
// whatever time zone the viewer's device is set to (OCH-242).
const TZ = "Asia/Manila";

const pad = (n: number) => String(n).padStart(2, "0");

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

/** Year, month (1-12), day, hour (0-23) and minute of a moment, in Manila. */
function manilaParts(date: Date) {
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(partsFormat.formatToParts(date).find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
  };
}

/** "YYYY-MM-DD" of a moment (e.g. a shift's start), in Manila. */
export function toLocalKey(date: Date) {
  const p = manilaParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "HH:mm" (24-hour) of a moment, in Manila. */
export function toLocalTime(date: Date) {
  const p = manilaParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * Today's Manila date as a plain calendar date (local midnight), for building
 * week strips and month grids. Read its fields with getFullYear/getMonth/getDate
 * and key its cells with dayKey, not toLocalKey.
 */
export function manilaToday(now: Date = new Date()) {
  const p = manilaParts(now);
  return new Date(p.year, p.month - 1, p.day);
}

/** "YYYY-MM-DD" of a plain calendar date built with new Date(y, m, d). */
export function dayKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fmtClock(date: Date) {
  return date.toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });
}

export function fmtLongDate(date: Date) {
  return date
    .toLocaleDateString("en-US", {
      timeZone: TZ,
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
}

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
