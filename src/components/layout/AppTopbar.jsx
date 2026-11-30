"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, LogOut, Settings, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/components/AuthProvider";
import { NAV_GROUPS } from "@/components/layout/navigation";
import { initials } from "@/lib/format";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

export default function AppTopbar({ onMenu }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { practiceShort, lawyerName } = usePracticeProfile();

  const current = NAV_GROUPS.flatMap((group) => group.items)
    .filter((item) => (item.to === "/" ? pathname === "/" : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];

  return (
    <header className="sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between border-b border-white/70 bg-white/75 px-5 shadow-[0_8px_28px_-24px_rgba(15,35,58,0.35)] backdrop-blur-xl sm:px-7 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onMenu}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border bg-card text-foreground/75 transition-colors hover:bg-brand-soft hover:text-brand-strong lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="hidden items-center gap-2.5 text-[13px] text-muted-foreground sm:flex">
          <span className="font-medium text-brand-strong">{practiceShort}</span>
          <span className="text-brand/50">/</span>
        </div>
        <h1 className="truncate font-heading text-[14.5px] font-semibold text-ink">
          {current ? current.label : "Portal"}
        </h1>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex max-w-[48vw] items-center gap-2.5 rounded-full border border-border/80 bg-white/90 py-1.5 pl-1.5 pr-2.5 shadow-sm transition-all hover:border-brand/35 hover:bg-gradient-to-r hover:from-brand-soft hover:to-brand-soft hover:shadow-md sm:max-w-none">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand to-brand-strong text-[11px] font-semibold text-white shadow-sm">
              {initials(lawyerName)}
            </span>
            <span className="hidden max-w-[150px] truncate text-left text-[12px] font-medium text-ink sm:block">
              {lawyerName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-[12px] font-normal text-muted-foreground">
              {user?.email || lawyerName}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings" className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" /> Practice settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => logout()}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
