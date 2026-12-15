"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/shared/sidebar";
import { Navbar } from "@/components/shared/navbar";
import { PwaBottomNav } from "@/components/shared/pwa-bottom-nav";

const READER_ROUTE_REGEX = /^\/story\/[^/]+\/read(?:\/|$)/;

export function PlatformShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isReaderRoute = READER_ROUTE_REGEX.test(pathname);

  if (isReaderRoute) {
    return (
      <div className="relative min-h-screen w-full bg-[#FAF8F5] text-stone-900 pb-16 md:pb-0 transition-colors">
        <main className="w-full min-h-screen">{children}</main>
        <PwaBottomNav />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#FAF8F5] text-stone-900 pb-16 md:pb-0 transition-colors">
      <Navbar />
      <div className="flex w-full flex-1 px-2 sm:px-4 lg:px-6">
        <Sidebar />
        <main className="flex-1 overflow-y-auto px-2 py-6 sm:px-4 lg:px-6">
          {children}
        </main>
      </div>
      <PwaBottomNav />
    </div>
  );
}
