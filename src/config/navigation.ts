import {
  BriefcaseBusiness,
  ChartColumn,
  GitCompareArrows,
  LayoutDashboard,
  Radar,
  Settings,
  SquareKanban,
  Users,
  type LucideIcon,
} from "lucide-react";

import { analyticsModule } from "@/features/analytics/module";
import { candidatesModule } from "@/features/candidates/module";
import { pipelineModule } from "@/features/crm/module";
import { dashboardModule } from "@/features/dashboard/module";
import { jobsModule } from "@/features/jobs/module";
import { matchingModule } from "@/features/matching/module";
import { settingsModule } from "@/features/settings/module";
import { sourcingModule } from "@/features/sourcing/module";
import type { ModuleDefinition } from "@/types/module";

export interface NavItem {
  module: ModuleDefinition;
  icon: LucideIcon;
}

export const PRIMARY_NAV: readonly NavItem[] = [
  { module: dashboardModule, icon: LayoutDashboard },
  { module: jobsModule, icon: BriefcaseBusiness },
  { module: candidatesModule, icon: Users },
  { module: sourcingModule, icon: Radar },
  { module: matchingModule, icon: GitCompareArrows },
  { module: pipelineModule, icon: SquareKanban },
  { module: analyticsModule, icon: ChartColumn },
];

export const SECONDARY_NAV: readonly NavItem[] = [{ module: settingsModule, icon: Settings }];

export const ALL_NAV: readonly NavItem[] = [...PRIMARY_NAV, ...SECONDARY_NAV];

/** Returns true when `pathname` is the module root or one of its sub-routes. */
export function isNavItemActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
