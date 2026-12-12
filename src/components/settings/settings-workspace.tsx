"use client";

import { useState } from "react";
import {
  CalendarClock,
  CalendarOff,
  Landmark,
  Scale,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import {
  LabourRulesTab,
  type LabourSettings,
} from "@/components/settings/labour-rules";
import {
  HolidaysTab,
  type HolidayBrand,
  type HolidayItem,
} from "@/components/settings/holidays-panel";
import {
  LeaveTab,
  type LeaveEmployee,
  type LeaveItem,
} from "@/components/settings/leave-panel";
import {
  OverridesTab,
  type OverrideItem,
} from "@/components/settings/overrides-panel";

export interface SettingsWorkspaceProps {
  settings: LabourSettings;
  holidays: HolidayItem[];
  leaves: LeaveItem[];
  overrides: OverrideItem[];
  employees: LeaveEmployee[];
  brands: HolidayBrand[];
}

export function SettingsWorkspace({
  settings,
  holidays,
  leaves,
  overrides,
  employees,
  brands,
}: SettingsWorkspaceProps) {
  const [tab, setTab] = useState("rules");

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value="rules">
          <Scale className="size-3.5" />
          Labour rules
        </TabsTrigger>
        <TabsTrigger value="holidays">
          <Landmark className="size-3.5" />
          Public holidays
        </TabsTrigger>
        <TabsTrigger value="leave">
          <CalendarOff className="size-3.5" />
          Leave &amp; comp-offs
        </TabsTrigger>
        <TabsTrigger value="overrides">
          <CalendarClock className="size-3.5" />
          Availability overrides
        </TabsTrigger>
      </TabsList>

      <TabsContent value="rules">
        <LabourRulesTab settings={settings} />
      </TabsContent>

      <TabsContent value="holidays">
        <HolidaysTab holidays={holidays} brands={brands} />
      </TabsContent>

      <TabsContent value="leave">
        <LeaveTab leaves={leaves} employees={employees} />
      </TabsContent>

      <TabsContent value="overrides">
        <OverridesTab overrides={overrides} employees={employees} />
      </TabsContent>
    </Tabs>
  );
}
