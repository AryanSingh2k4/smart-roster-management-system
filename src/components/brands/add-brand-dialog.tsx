"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { saveBrand } from "@/lib/actions";
import { Button, Dialog, Field, Input } from "@/components/ui";

export function AddBrandDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (message: string, brandName: string) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Enter the brand name.");
      return;
    }
    if (cleanName.length < 2) {
      setError("Brand names need at least two characters.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await saveBrand({ name: cleanName });
      if (result.ok) onSaved(`${cleanName} was added to the portfolio.`, cleanName);
      else setError(result.error);
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
      title="Add brand"
      description="Create the brand shell first — processes and calendars are configured next."
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="brand-form" size="sm" disabled={pending}>
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            Add brand
          </Button>
        </>
      }
    >
      <form
        id="brand-form"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field
          label="Brand name"
          htmlFor="brand-name"
          hint="Shown across assignments, calendars and roster views."
        >
          <Input
            id="brand-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Northwind"
            autoComplete="off"
            disabled={pending}
            autoFocus
          />
        </Field>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Dialog>
  );
}
