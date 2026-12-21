import type { ReactNode } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { getWorkspaceName } from "@/lib/env";

export interface ShellUser {
  name: string;
  email: string;
  roleLabel: string;
  organizationName: string;
}

/** `user` is null in demo mode (Supabase not configured). */
export function AppShell({ children, user }: { children: ReactNode; user: ShellUser | null }) {
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-white px-3 py-2 text-sm text-abn-navy focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AppSidebar />
      <div className="relative flex min-w-0 flex-1 flex-col bg-background">
        <TopBar workspaceName={user?.organizationName ?? getWorkspaceName()} user={user} />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 outline-none sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
