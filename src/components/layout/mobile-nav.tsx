"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, Menu, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const MOBILE_NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/roster", label: "Roster", icon: CalendarDays },
  { href: "/conflicts", label: "Conflicts", icon: ShieldAlert },
];

export function MobileNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex items-center gap-1 md:hidden">
      <Menu className="mr-1 size-5 text-muted" />
      {MOBILE_NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12.5px] font-medium",
            isActive(href) ? "bg-canvas text-ink" : "text-muted",
          )}
        >
          <Icon className="size-[14px]" />
          {label}
        </Link>
      ))}
    </div>
  );
}
