"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Clock,
  Users,
  Bell,
  HelpCircle,
  CalendarCog,
} from "lucide-react";

type Role = "owner" | "worker";

const ownerLinks = [
  { href: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    href: "/owner/shift-management",
    label: "Shift Management",
    icon: CalendarCog,
  },
  { href: "/owner/workers", label: "Workers", icon: Users },
  { href: "/owner/notifications", label: "Notifications", icon: Bell },
  { href: "/owner/help-support", label: "Help & Support", icon: HelpCircle },
];

const workerLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/my_shift", label: "My Shifts", icon: Clock },
  { href: "/my_profile", label: "My Profile", icon: Users },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/help_support", label: "Help & Support", icon: HelpCircle },
];

export function NavbarLinks({ role }: { role: Role | null }) {
  const pathname = usePathname();
  const isActive = (path: string) => pathname === path;

  const linkBaseStyle =
    "flex w-* items-center gap-2 px-3 py-1.5 text-left transition-colors border rounded-md text-xs group";
  const activeStyle = "bg-white text-[hsl(var(--dark-blue))] border-white";
  const inactiveStyle =
    "text-white border-white hover:text-[hsl(var(--dark-blue))] hover:bg-white";

  // Anyone who isn't an owner gets the worker links
  const links = role === "owner" ? ownerLinks : workerLinks;

  return (
    <div className="text-sm flex flex-col gap-5 font-sans">
      {links.map((link) => {
        const LinkIcon = link.icon;

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            className={`${linkBaseStyle} ${isActive(link.href) ? activeStyle : inactiveStyle}`}
          >
            <LinkIcon
              className={`w-5 h-5 transition-colors ${
                isActive(link.href)
                  ? "text-[hsl(var(--dark-blue))]"
                  : "text-white group-hover:text-[hsl(var(--dark-blue))]"
              }`}
            />
            <span>{link.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
