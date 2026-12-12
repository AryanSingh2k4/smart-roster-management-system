"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Scale } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
} from "@/components/ui";
import { saveSettings } from "@/lib/actions";
import { InlineError, InlineSuccess } from "@/components/settings/shared";

export interface LabourSettings {
  maxConsecutiveDays: number;
  minWeeklyOffs: number;
  fairnessThreshold: number;
}

export function LabourRulesTab({ settings }: { settings: LabourSettings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [maxConsecutiveDays, setMaxConsecutiveDays] = useState(
    String(settings.maxConsecutiveDays),
  );
  const [minWeeklyOffs, setMinWeeklyOffs] = useState(String(settings.minWeeklyOffs));
  const [fairnessThreshold, setFairnessThreshold] = useState(
    String(settings.fairnessThreshold),
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const previewMax = Number(maxConsecutiveDays) || settings.maxConsecutiveDays;
  const previewWeekly = minWeeklyOffs === "" ? settings.minWeeklyOffs : Number(minWeeklyOffs);
  const previewFairness =
    fairnessThreshold === "" ? settings.fairnessThreshold : Number(fairnessThreshold);

  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setError(null);
    setSaved(false);
  };

  const save = () => {
    const max = Number(maxConsecutiveDays);
    const weekly = Number(minWeeklyOffs);
    const fairness = Number(fairnessThreshold);

    if (!Number.isInteger(max) || max < 1 || max > 14) {
      setError("Maximum consecutive days must be a whole number between 1 and 14.");
      return;
    }
    if (!Number.isInteger(weekly) || weekly < 0 || weekly > 7) {
      setError("Minimum weekly offs must be a whole number between 0 and 7.");
      return;
    }
    if (!Number.isInteger(fairness) || fairness < 0 || fairness > 14) {
      setError("Fairness threshold must be a whole number between 0 and 14.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveSettings({
        maxConsecutiveDays: max,
        minWeeklyOffs: weekly,
        fairnessThreshold: fairness,
      });
      if (result.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Labour rules</CardTitle>
          <p className="mt-0.5 text-[12.5px] text-muted">
            These limits are enforced when a roster is generated and re-validated after edits.
          </p>
        </div>
        <Scale className="size-4 text-muted" />
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <Field
              label="Maximum consecutive working days"
              htmlFor="max-consecutive-days"
              hint="A continuous run longer than this raises a warning. Six is the usual full-week ceiling."
            >
              <div className="flex items-center gap-2">
                <Input
                  id="max-consecutive-days"
                  type="number"
                  min={1}
                  max={14}
                  step={1}
                  value={maxConsecutiveDays}
                  onChange={(event) =>
                    update(setMaxConsecutiveDays)(event.target.value)
                  }
                  className="w-24 tabular-nums"
                />
                <span className="text-[12px] text-muted">days in a row</span>
              </div>
            </Field>

            <div className="h-px bg-line" />

            <Field
              label="Minimum weekly offs"
              htmlFor="min-weekly-offs"
              hint="Derived after coverage is allocated. Preferences move, but this floor is protected."
            >
              <div className="flex items-center gap-2">
                <Input
                  id="min-weekly-offs"
                  type="number"
                  min={0}
                  max={7}
                  step={1}
                  value={minWeeklyOffs}
                  onChange={(event) => update(setMinWeeklyOffs)(event.target.value)}
                  className="w-24 tabular-nums"
                />
                <span className="text-[12px] text-muted">offs per ISO week</span>
              </div>
            </Field>

            <div className="h-px bg-line" />

            <Field
              label="Weekend-off fairness threshold"
              htmlFor="fairness-threshold"
              hint="The allowed spread between the most and least weekend offs across the team before a fairness warning is logged."
            >
              <div className="flex items-center gap-2">
                <Input
                  id="fairness-threshold"
                  type="number"
                  min={0}
                  max={14}
                  step={1}
                  value={fairnessThreshold}
                  onChange={(event) =>
                    update(setFairnessThreshold)(event.target.value)
                  }
                  className="w-24 tabular-nums"
                />
                <span className="text-[12px] text-muted">offs of spread</span>
              </div>
            </Field>

            {error && <InlineError>{error}</InlineError>}
            {saved && <InlineSuccess>Rules saved and validation refreshed.</InlineSuccess>}

            <div className="flex justify-end border-t border-line pt-3">
              <Button size="sm" onClick={save} disabled={pending}>
                {pending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Save rules
              </Button>
            </div>
          </div>

          <aside className="rounded-xl border border-line bg-canvas/50 p-4">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Policy preview
            </div>
            <p className="mt-2.5 text-[13.5px] font-medium leading-relaxed text-ink">
              Employees work at most{" "}
              <span className="tabular-nums">{previewMax}</span> consecutive days and get at
              least <span className="tabular-nums">{previewWeekly}</span> weekly off
              {previewWeekly === 1 ? "" : "s"}.
            </p>
            <div className="my-3 h-px bg-line" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              Weekend offs stay within{" "}
              <span className="font-medium text-ink-soft tabular-nums">
                {previewFairness}
              </span>{" "}
              of each other before a fairness warning appears.
            </p>
            <div className="mt-4 rounded-lg border border-line bg-surface p-2.5 text-[11px] leading-relaxed text-muted">
              Coverage is mandatory. If a preferred weekly off would leave an operating day
              short, the off shifts and the trade-off is logged as an info conflict.
            </div>
          </aside>
        </div>
      </CardContent>
    </Card>
  );
}
