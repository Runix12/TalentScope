"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandLogo, BrandMark } from "@/components/brand/brand-logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { PRIMARY_NAV, SECONDARY_NAV, isNavItemActive, type NavItem } from "@/config/navigation";

function NavList({ items, pathname }: { items: readonly NavItem[]; pathname: string }) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      {items.map(({ module, icon: Icon }) => {
        const active = isNavItemActive(module.href, pathname);
        return (
          <SidebarMenuItem key={module.id}>
            <SidebarMenuButton
              asChild
              isActive={active}
              tooltip={module.title}
              className="h-9 text-sidebar-foreground/85 data-[active=true]:font-normal data-[active=true]:text-white data-[active=true]:shadow-[inset_3px_0_0_var(--sidebar-primary)]"
            >
              <Link
                href={module.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpenMobile(false)}
              >
                <Icon aria-hidden="true" />
                <span>{module.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon" aria-label="Main navigation">
      <SidebarHeader className="gap-3 px-3 pt-4 pb-2">
        <Link
          href="/dashboard"
          className="block rounded-md focus-visible:outline-sidebar-ring"
          aria-label="TalentScope home"
        >
          <span className="block rounded-md bg-white px-3 py-2.5 group-data-[collapsible=icon]:hidden">
            <BrandLogo priority />
          </span>
          <span className="hidden size-8 rounded-md bg-white p-1 group-data-[collapsible=icon]:block">
            <BrandMark className="size-6" />
          </span>
        </Link>
        <div className="px-1 group-data-[collapsible=icon]:hidden">
          <p className="font-heading text-lg leading-tight font-semibold text-white">TalentScope</p>
          <p className="text-xs font-light text-abn-pale-teal">Recruitment intelligence</p>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-abn-pale-teal">Recruitment</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavList items={PRIMARY_NAV} pathname={pathname} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="pb-4">
        <NavList items={SECONDARY_NAV} pathname={pathname} />
        <p className="px-2 text-xs font-light text-abn-pale-teal group-data-[collapsible=icon]:hidden">
          Phase 7 · Production readiness
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
