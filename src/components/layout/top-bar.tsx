"use client";

import Form from "next/form";
import Link from "next/link";
import { Bell, Building2, LogOut, Search, UserRound } from "lucide-react";

import type { ShellUser } from "@/components/layout/app-shell";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { signOut } from "@/lib/auth/actions";

export function TopBar({ workspaceName, user }: { workspaceName: string; user: ShellUser | null }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-white/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-white/85 sm:px-4">
      <SidebarTrigger className="text-abn-navy" aria-label="Toggle navigation" />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-5" />

      <div className="flex min-w-0 items-center gap-2">
        <span className="sr-only">Workspace:</span>
        <Building2 aria-hidden="true" className="hidden size-4 text-abn-teal-text sm:block" />
        <span className="truncate font-heading text-sm font-semibold text-abn-navy">
          {workspaceName}
        </span>
      </div>

      <Form
        role="search"
        action="/search"
        className="relative mx-auto hidden w-full max-w-md md:block"
        onSubmit={user ? undefined : (event) => event.preventDefault()}
      >
        <label htmlFor="global-search" className="sr-only">
          {user ? "Search candidates, vacancies and activities" : "Search (sign in to use)"}
        </label>
        <Search
          aria-hidden="true"
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="global-search"
          name="q"
          type="search"
          maxLength={100}
          placeholder={
            user ? "Search candidates, vacancies, notes…" : "Search needs a connected workspace"
          }
          disabled={!user}
          className="h-9 bg-muted pl-9"
        />
      </Form>

      <div className="ml-auto flex items-center gap-1 md:ml-0">
        {user ? (
          <Button asChild variant="ghost" size="icon" className="text-abn-navy md:hidden">
            <Link href="/search" aria-label="Search">
              <Search aria-hidden="true" />
            </Link>
          </Button>
        ) : null}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-abn-navy"
              aria-label="Notifications (not available yet)"
              aria-disabled="true"
            >
              <Bell aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            In-app notifications are not built yet. The weekly summary is on the dashboard and sent
            by n8n.
          </TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2 text-abn-navy" aria-label="User menu">
              <span className="flex size-7 items-center justify-center rounded-full bg-secondary">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              <span className="hidden max-w-40 truncate text-sm font-normal lg:inline">
                {user ? user.name : "Demo mode"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            {user ? (
              <>
                <DropdownMenuLabel className="space-y-0.5">
                  <span className="block truncate text-sm">{user.name}</span>
                  <span className="block truncate text-xs font-light text-muted-foreground">
                    {user.email}
                  </span>
                  <span className="block text-xs font-light text-abn-teal-text">
                    {user.roleLabel} · {user.organizationName}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <form action={signOut}>
                  <DropdownMenuItem asChild>
                    <button type="submit" className="w-full">
                      <LogOut aria-hidden="true" />
                      Sign out
                    </button>
                  </DropdownMenuItem>
                </form>
              </>
            ) : (
              <DropdownMenuLabel className="space-y-0.5">
                <span className="block text-sm">Demo mode</span>
                <span className="block text-xs font-light text-muted-foreground">
                  No Supabase project is connected, so sign-in is disabled and demo data is shown.
                </span>
              </DropdownMenuLabel>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
