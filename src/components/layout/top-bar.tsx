"use client";

import { Bell, Building2, Search, UserRound } from "lucide-react";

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

export function TopBar({ workspaceName }: { workspaceName: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-white/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-white/85 sm:px-4">
      <SidebarTrigger className="text-abn-navy" aria-label="Toggle navigation" />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-5" />

      <div className="flex min-w-0 items-center gap-2">
        <span className="sr-only">Workspace:</span>
        <Building2 aria-hidden="true" className="hidden size-4 text-abn-teal-text sm:block" />
        <span className="truncate font-heading text-sm font-semibold text-abn-navy">{workspaceName}</span>
      </div>

      <form
        role="search"
        className="relative mx-auto hidden w-full max-w-md md:block"
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor="global-search" className="sr-only">
          Search candidates, jobs and activities (available from Phase 3)
        </label>
        <Search aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="global-search"
          type="search"
          placeholder="Search candidates, jobs… (from Phase 3)"
          disabled
          className="h-9 bg-muted pl-9"
        />
      </form>

      <div className="ml-auto flex items-center gap-1 md:ml-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-abn-navy md:hidden"
              aria-label="Search (available from Phase 3)"
              aria-disabled="true"
            >
              <Search aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Search is available from Phase 3</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-abn-navy"
              aria-label="Notifications (available from Phase 6)"
              aria-disabled="true"
            >
              <Bell aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Notifications arrive with weekly automation (Phase 6)</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2 text-abn-navy" aria-label="User menu">
              <span className="flex size-7 items-center justify-center rounded-full bg-secondary">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              <span className="hidden text-sm font-normal lg:inline">Not signed in</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="space-y-0.5">
              <span className="block text-sm">Not signed in</span>
              <span className="block text-xs font-light text-muted-foreground">
                Authentication and roles arrive in Phase 2.
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>Profile</DropdownMenuItem>
            <DropdownMenuItem disabled>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
