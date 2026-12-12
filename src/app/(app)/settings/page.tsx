import { PageHeader } from "@/components/shared/page-header";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import {
  getSettings,
  listBrands,
  listEmployees,
  listHolidays,
  listLeaves,
  listOverrides,
} from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = getSettings();
  const holidays = listHolidays();
  const leaves = listLeaves();
  const overrides = listOverrides();
  const employees = listEmployees().filter((employee) => employee.active);
  const brands = listBrands();

  return (
    <>
      <PageHeader
        eyebrow="Rules & people ops"
        title="Settings"
        description={`Labour limits, public holidays, leave and one-day availability for ${employees.length} active people across ${brands.length} brands. Changes feed straight into the next roster validation.`}
      />
      <SettingsWorkspace
        settings={settings}
        holidays={holidays}
        leaves={leaves}
        overrides={overrides}
        employees={employees}
        brands={brands}
      />
    </>
  );
}
