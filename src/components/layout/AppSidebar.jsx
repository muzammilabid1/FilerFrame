"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FileWarning,
  CalendarDays,
  SquareCheck,
  FolderOpen,
  Inbox,
  MessageSquare,
  ScanText,
  Scale,
  History,
  ChartColumn,
  Settings,
  Bell,
  X,
} from "lucide-react";
import { NAV_GROUPS } from "@/components/layout/navigation";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { cn } from "@/lib/utils";

const ICONS = {
  LayoutDashboard,
  Users,
  Briefcase,
  FileWarning,
  CalendarDays,
  SquareCheck,
  FolderOpen,
  Inbox,
  MessageSquare,
  ScanText,
  Scale,
  History,
  ChartColumn,
  Settings,
  Bell,
};

export default function AppSidebar({ onNavigate, onClose }) {
  const pathname = usePathname();
  const { workspace } = usePracticeProfile();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-gradient-to-br from-white/20 to-white/[0.07] text-white shadow-[0_6px_18px_rgba(4,12,28,0.2)]">
            <Scale className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </span>
          <span className="leading-tight">
            <span className="block font-heading text-[15px] font-semibold text-white">FilerFrame</span>
            <span className="block text-[10.5px] font-medium uppercase tracking-[0.16em] text-slate-300">
              Tax practice
            </span>
          </span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-xl text-slate-300 transition-all duration-200 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-3.5 py-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon] || LayoutDashboard;
                const active =
                  item.to === "/"
                    ? pathname === "/"
                    : pathname === item.to || pathname.startsWith(`${item.to}/`);
                return (
                  <li key={item.to}>
                    <Link
                      href={item.to}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200",
                        active
                          ? "bg-gradient-to-r from-white/[0.17] to-cyan-300/[0.10] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14),0_5px_16px_rgba(5,14,31,0.12)]"
                          : "text-slate-300 hover:translate-x-0.5 hover:bg-gradient-to-r hover:from-white/[0.10] hover:to-cyan-300/[0.06] hover:text-white",
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-cyan-200 shadow-[0_0_12px_rgba(165,243,252,0.55)]" />
                      )}
                      <Icon
                        className={cn(
                          "sidebar-nav-icon h-4 w-4 shrink-0 transition-colors duration-200",
                          active ? "text-cyan-100" : "text-slate-400 group-hover:text-cyan-100",
                        )}
                        strokeWidth={2}
                      />

                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 via-white/[0.06] to-cyan-300/[0.035] p-4 shadow-inner">
          <p className="truncate text-[12.5px] font-semibold text-white">
            {workspace?.name || "Your practice"}
          </p>
          <p className="mt-1 text-[10.5px] capitalize text-slate-300">Solo lawyer workspace</p>
        </div>
      </div>
    </div>
  );
}
