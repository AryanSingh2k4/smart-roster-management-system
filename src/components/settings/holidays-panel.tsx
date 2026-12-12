"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Field,
  Input,
  Select,
  Table,
  TableEmpty,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { deleteHoliday, saveHoliday } from "@/lib/actions";
import { InlineError, formatDate } from "@/components/settings/shared";

export interface HolidayItem {
  id: string;
  date: string;
  name: string;
  scope: string;
  scopeName: string | null;
}

export interface HolidayBrand {
  id: string;
  name: string;
}

export function HolidaysTab({
  holidays,
  brands,
}: {
  holidays: HolidayItem[];
  brands: HolidayBrand[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date));

  const remove = (holiday: HolidayItem) => {
    setError(null);
    setBusyId(holiday.id);
    startTransition(async () => {
      const result = await deleteHoliday(holiday.id);
      if (result.ok) {
        router.refresh();
      } else {
        setError(result.error);
      }
      setBusyId(null);
    });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Public holidays</CardTitle>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Global holidays close every brand. Brand-scoped holidays only affect that
              brand&apos;s operating calendar.
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            Add holiday
          </Button>
        </CardHeader>

        {error && (
          <div className="px-5 pb-3">
            <InlineError>{error}</InlineError>
          </div>
        )}

        <CardContent className="border-t border-line p-0">
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH className="pl-5">Date</TH>
                <TH>Holiday</TH>
                <TH>Scope</TH>
                <TH className="w-16 pr-5 text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {sorted.length === 0 ? (
                <TableEmpty colSpan={4}>
                  No holidays configured. Add one to close the relevant operating calendars.
                </TableEmpty>
              ) : (
                sorted.map((holiday) => {
                  const global = holiday.scope === "global";
                  return (
                    <TR key={holiday.id}>
                      <TD className="whitespace-nowrap pl-5 text-[12px] tabular-nums text-ink-soft">
                        {formatDate(holiday.date)}
                      </TD>
                      <TD className="text-[12.5px] font-medium text-ink">{holiday.name}</TD>
                      <TD>
                        <Badge
                          variant={global ? "neutral" : "accent"}
                          className="h-5 text-[10px]"
                        >
                          {global ? "Global" : holiday.scopeName ?? "Brand"}
                        </Badge>
                      </TD>
                      <TD className="pr-5 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${holiday.name}`}
                          title="Delete holiday"
                          disabled={pending}
                          onClick={() => remove(holiday)}
                          className="text-muted hover:text-danger"
                        >
                          {pending && busyId === holiday.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </Button>
                      </TD>
                    </TR>
                  );
                })
              )}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      <AddHolidayDialog
        open={open}
        onOpenChange={setOpen}
        brands={brands}
        onSaved={() => router.refresh()}
      />
    </>
  );
}

function AddHolidayDialog({
  open,
  onOpenChange,
  brands,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brands: HolidayBrand[];
  onSaved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [scope, setScope] = useState("global");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDate("");
    setName("");
    setScope("global");
    setError(null);
  }, [open]);

  const save = () => {
    if (!date) {
      setError("Pick the holiday date.");
      return;
    }
    if (!name.trim()) {
      setError("Give the holiday a name.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveHoliday({ date, name: name.trim(), scope });
      if (result.ok) {
        onOpenChange(false);
        onSaved();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add public holiday"
      description="Holidays are applied to the operating calendar before demand is calculated."
      footer={
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={pending}>
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add holiday
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Date" htmlFor="holiday-date">
          <Input
            id="holiday-date"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
          />
        </Field>

        <Field label="Holiday name" htmlFor="holiday-name">
          <Input
            id="holiday-name"
            placeholder="e.g. Diwali"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
          />
        </Field>

        <Field
          label="Applies to"
          htmlFor="holiday-scope"
          hint="Global closes all brands. A brand-scoped holiday only affects that brand's calendars."
        >
          <Select
            id="holiday-scope"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          >
            <option value="global">Global — all brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </Select>
        </Field>

        {error && <InlineError>{error}</InlineError>}
      </div>
    </Dialog>
  );
}
