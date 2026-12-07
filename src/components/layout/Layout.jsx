"use client";
import { useState } from "react";

import AppSidebar from "@/components/layout/AppSidebar";
import AppTopbar from "@/components/layout/AppTopbar";

export default function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-transparent">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[clamp(224px,18.6vw,268px)] border-r border-slate-900/30 bg-gradient-to-b from-[#202f4d] via-[#192740] to-[#142035] shadow-[8px_0_34px_-22px_rgba(20,32,53,0.48)] lg:block">
        <AppSidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Practice navigation"
            className="absolute inset-y-0 left-0 w-[min(78vw,280px)] animate-rise border-r border-slate-900/30 bg-gradient-to-b from-[#202f4d] via-[#192740] to-[#142035] shadow-2xl"
          >
            <AppSidebar onNavigate={() => setMobileOpen(false)} onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col lg:pl-[clamp(224px,18.6vw,268px)]">
        <AppTopbar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
          {children}
        </main>
      </div>
    </div>
  );
}
