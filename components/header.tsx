import Link from "next/link";
import { Bell, CircleUserRound } from "lucide-react";

export default function Header({
  notificationsHref,
  profileHref,
}: {
  notificationsHref: string;
  profileHref?: string;
}) {
  return (
    <header className="flex items-center justify-between px-8 lg:px-12 py-6">
      <p className="ml-8 sm:ml-0 text-xl font-bold tracking-tight text-[hsl(var(--dark-blue))]">
        FRENS ICE CREAM
      </p>

      <div className="flex items-center gap-2.5">
        <Link
          href={notificationsHref}
          aria-label="Notifications"
          className="rounded-lg p-1 text-[hsl(var(--dark-blue))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Bell className="h-8 w-7" strokeWidth={1.8} aria-hidden />
        </Link>
        {profileHref && (
          <Link
            href={profileHref}
            aria-label="My profile"
            className="rounded-lg p-1 text-[hsl(var(--dark-blue))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <CircleUserRound className="h-8 w-8" strokeWidth={1.5} aria-hidden />
          </Link>
        )}
      </div>
    </header>
  );
}
