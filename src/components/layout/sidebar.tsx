"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Database,
  LayoutDashboard,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Users,
  Waypoints,
} from "lucide-react";
import { cn } from "@/lib/utils";

const COLLAPSE_KEY = "rosterly:sidebar-collapsed";

const PRIMARY = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/roster", label: "Roster", icon: CalendarDays },
  { href: "/conflicts", label: "Conflicts", icon: ShieldAlert },
];

const SETUP = [
  { href: "/team", label: "Team & pods", icon: Users },
  { href: "/brands", label: "Brands & processes", icon: Waypoints },
  { href: "/assignments", label: "Assignments", icon: Network },
  { href: "/calendar", label: "Operating calendar", icon: ClipboardList },
  { href: "/settings", label: "Rules & holidays", icon: Settings },
];

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center rounded-lg text-[13px] font-medium transition-colors",
        collapsed ? "h-9 justify-center" : "gap-2.5 px-2.5 py-[7px]",
        active
          ? collapsed
            ? "bg-accent-soft text-accent"
            : "bg-accent-soft/80 text-accent"
          : "text-muted hover:bg-canvas hover:text-ink",
      )}
    >
      {active && !collapsed && (
        <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent" />
      )}
      <Icon
        className={cn(
          "size-[15px] shrink-0",
          active ? "text-accent" : "text-muted group-hover:text-ink-soft",
        )}
        strokeWidth={1.9}
      />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

export function Sidebar({ footer }: { footer?: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  // Restore the preference after mount so server and client markup agree.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* storage unavailable — keep the default */
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <aside
      data-collapsed={collapsed ? "true" : "false"}
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface/80 backdrop-blur-xl md:flex",
        "transition-[width] duration-200 ease-out",
        collapsed ? "w-[72px]" : "w-[240px]",
      )}
    >
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-line",
          collapsed ? "justify-center px-2" : "gap-2.5 px-4",
        )}
      >
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5"
          title="Rosterly overview"
        >
          <div className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-primary text-white shadow-raised">
            <span className="text-[13px] font-semibold leading-none tracking-tight">R</span>
          </div>
          {!collapsed && (
            <div className="leading-none">
              <div className="text-[13.5px] font-semibold tracking-tight">
                Rosterly
              </div>
              <div className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted">
                Operations
              </div>
            </div>
          )}
        </Link>
      </div>

      <nav
        className={cn(
          "flex-1 space-y-6 overflow-y-auto py-4",
          collapsed ? "px-2" : "px-2.5",
        )}
      >
        <div className="space-y-0.5">
          {PRIMARY.map((item) => (
            <NavLink
              key={item.href}
              {...item}
              active={isActive(item.href)}
              collapsed={collapsed}
            />
          ))}
        </div>
        <div>
          {collapsed ? (
            <div className="mx-auto mb-2 h-px w-6 bg-line" />
          ) : (
            <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted/80">
              Setup
            </div>
          )}
          <div className="space-y-0.5">
            {SETUP.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={isActive(item.href)}
                collapsed={collapsed}
              />
            ))}
          </div>
        </div>
      </nav>

      <div
        className={cn(
          "space-y-2 border-t border-line",
          collapsed ? "p-2" : "p-3",
        )}
      >
        {collapsed ? (
          <Link
            href="/settings"
            title="Workspace data"
            className="grid h-9 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <Database className="size-4" />
          </Link>
        ) : (
          footer
        )}

        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "focus-ring flex w-full items-center rounded-lg text-[12px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink",
            collapsed ? "h-9 justify-center" : "gap-2 px-2.5 py-1.5",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" strokeWidth={1.9} />
          ) : (
            <>
              <PanelLeftClose className="size-4" strokeWidth={1.9} />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
