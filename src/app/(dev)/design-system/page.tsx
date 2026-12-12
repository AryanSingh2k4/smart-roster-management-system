"use client";

import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Field,
  Input,
  Progress,
  Select,
  Separator,
  Sheet,
  Skeleton,
  Switch,
  Table,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TBody,
  TD,
  TH,
  THead,
  Textarea,
  TR,
  Tooltip,
} from "@/components/ui";
import { cn } from "@/lib/utils";

const employees = [
  {
    name: "Priya Sharma",
    email: "priya@rosterly.io",
    pod: "Pod Aurora",
    process: "CS",
    status: "Working",
    variant: "success" as const,
    shift: "09:00 – 18:00",
  },
  {
    name: "Arjun Mehta",
    email: "arjun@rosterly.io",
    pod: "Pod Meridian",
    process: "ACC",
    status: "On leave",
    variant: "warning" as const,
    shift: "—",
  },
  {
    name: "Nisha Rao",
    email: "nisha@rosterly.io",
    pod: "Pod Vega",
    process: "RET",
    status: "Weekly off",
    variant: "neutral" as const,
    shift: "—",
  },
  {
    name: "Rohan Iyer",
    email: "rohan@rosterly.io",
    pod: "Pod Atlas",
    process: "NDR",
    status: "Uncovered",
    variant: "danger" as const,
    shift: "12:00 – 21:00",
  },
];

const swatches = [
  { name: "Canvas", className: "bg-canvas" },
  { name: "Surface", className: "bg-surface" },
  { name: "Ink", className: "bg-ink" },
  { name: "Accent", className: "bg-accent" },
  { name: "Success", className: "bg-success" },
  { name: "Warning", className: "bg-warning" },
  { name: "Danger", className: "bg-danger" },
  { name: "Info", className: "bg-info" },
];

function Section({
  number,
  kicker,
  title,
  file,
  description,
  children,
}: {
  number: string;
  kicker: string;
  title: string;
  file: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="scroll-mt-24">
      <div className="mb-5 flex items-start justify-between gap-6 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.09em] text-accent">
            {number} · {kicker}
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-ink">
            {title}
          </h2>
          <p className="mt-1 max-w-xl text-[13px] leading-5 text-muted">
            {description}
          </p>
        </div>
        <span className="hidden shrink-0 pt-1 font-mono text-[11px] text-muted sm:block">
          {file}
        </span>
      </div>
      {children}
    </section>
  );
}

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-line bg-surface py-1 pl-1 pr-2">
      <span
        className={cn(
          "size-4 rounded-[4px] ring-1 ring-inset ring-black/10",
          className,
        )}
      />
      <span className="text-[11px] text-ink-soft">{name}</span>
    </div>
  );
}

export default function DesignSystemPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSide, setSheetSide] = useState<"right" | "bottom">("right");
  const [tab, setTab] = useState("company");
  const [revalidate, setRevalidate] = useState(true);

  const openSheet = (side: "right" | "bottom") => {
    setSheetSide(side);
    setSheetOpen(true);
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <main className="mx-auto w-full max-w-5xl px-5 pb-24 pt-8 sm:px-8 sm:pt-10">
        {/* Masthead */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
              <ShieldCheck aria-hidden="true" className="size-4" />
            </span>
            <div className="leading-tight">
              <p className="text-[13px] font-semibold tracking-tight">Rosterly</p>
              <p className="text-[11px] text-muted">Design system</p>
            </div>
          </div>
          <Badge variant="outline" className="gap-1.5">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            v1.0 · Internal
          </Badge>
        </div>

        {/* Hero */}
        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_252px] lg:items-end">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
              Smart roster management
            </p>
            <h1 className="mt-3 max-w-2xl text-[34px] font-semibold leading-[1.12] tracking-tight sm:text-[42px]">
              A calm console for complicated operations.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted">
              The component foundation for Rosterly — dense enough for a
              36-person roster, quiet enough to trust at a glance. Hairline
              borders, near-black ink, and a single muted teal accent.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Badge variant="neutral" dot>
                16 primitives
              </Badge>
              <Badge variant="neutral">Tailwind v4</Badge>
              <Badge variant="neutral">Inter · 14px base</Badge>
            </div>
          </div>

          <div className="hidden border-l border-line pl-6 lg:block">
            <p className="text-[11px] font-medium uppercase tracking-[0.09em] text-muted">
              Principles
            </p>
            <ul className="mt-3 space-y-3">
              {[
                ["Restraint", "One accent. Hairlines before shadows."],
                ["Density", "Tabular numerals and compact rhythm."],
                ["Clarity", "Every operational state is labeled."],
              ].map(([title, detail], index) => (
                <li key={title} className="flex gap-2.5">
                  <span className="tabular pt-0.5 text-[11px] text-muted">
                    0{index + 1}
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">{title}</p>
                    <p className="text-[11px] leading-4 text-muted">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Foundation */}
        <Card className="mt-9 overflow-hidden">
          <div className="grid divide-y divide-line sm:grid-cols-[1.4fr_1fr] sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                  Palette
                </p>
                <span className="font-mono text-[10px] text-muted">@theme</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {swatches.map((swatch) => (
                  <Swatch key={swatch.name} {...swatch} />
                ))}
              </div>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                Typography
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-[30px] font-semibold leading-none tracking-tight">
                  Aa
                </span>
                <div>
                  <p className="text-[13px] font-medium text-ink">Inter</p>
                  <p className="text-[11px] text-muted">
                    14px base · 1.5 line height
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                <span className="tabular rounded-md border border-line bg-surface px-2 py-1">
                  0123456789
                </span>
                <span className="rounded-md border border-line bg-surface px-2 py-1">
                  cv02–cv11
                </span>
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-16 space-y-16">
          {/* 01 Buttons */}
          <Section
            number="01"
            kicker="Actions"
            title="Buttons"
            file="button.tsx"
            description="One primary per view. Secondary and outline carry the rest of the interface; ghost is for utility actions."
          >
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button>
                    <Plus aria-hidden="true" />
                    New roster
                  </Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="subtle">Subtle</Button>
                  <Button variant="danger">Delete</Button>
                  <Button disabled>Disabled</Button>
                </div>

                <Separator className="my-5" />

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button size="sm">Small</Button>
                  <Button size="md">Medium</Button>
                  <Button size="lg">Large</Button>
                  <Button size="icon" variant="secondary" aria-label="Add employee">
                    <Plus aria-hidden="true" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="View team">
                    <Users aria-hidden="true" />
                  </Button>
                  <Button variant="secondary">
                    Continue
                    <ChevronRight aria-hidden="true" />
                  </Button>
                  <Button variant="ghost">
                    Generate roster
                    <Sparkles aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </Section>

          {/* 02 Badges */}
          <Section
            number="02"
            kicker="Status"
            title="Badges"
            file="badge.tsx"
            description="Small, soft status pills. A dot is added when the badge needs to read as a live state rather than a label."
          >
            <Card>
              <CardContent className="grid gap-6 p-5 sm:grid-cols-2">
                <div>
                  <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                    Variants
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>Neutral</Badge>
                    <Badge variant="success">Success</Badge>
                    <Badge variant="warning">Warning</Badge>
                    <Badge variant="danger">Danger</Badge>
                    <Badge variant="info">Info</Badge>
                    <Badge variant="accent">Accent</Badge>
                    <Badge variant="outline">Outline</Badge>
                  </div>
                </div>
                <div>
                  <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                    With dot
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success" dot>
                      Published
                    </Badge>
                    <Badge variant="warning" dot>
                      Needs review
                    </Badge>
                    <Badge variant="danger" dot>
                      Blocking
                    </Badge>
                    <Badge variant="info" dot>
                      Draft
                    </Badge>
                    <Badge variant="neutral" dot>
                      Archived
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Section>

          {/* 03 Forms */}
          <Section
            number="03"
            kicker="Input"
            title="Form fields"
            file="input.tsx"
            description="Native controls, styled once. Labels sit tight, hints and errors share the same 12px rhythm."
          >
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Assignment details</CardTitle>
                  <CardDescription>
                    Add an employee to a brand process.
                  </CardDescription>
                </div>
                <Badge variant="accent" dot>
                  Draft
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label="Employee name"
                    hint="Legal name as it appears on payroll."
                    htmlFor="ds-name"
                  >
                    <Input id="ds-name" placeholder="e.g. Priya Sharma" />
                  </Field>
                  <Field label="Pod" htmlFor="ds-pod">
                    <Select id="ds-pod" defaultValue="aurora">
                      <option value="aurora">Pod Aurora</option>
                      <option value="meridian">Pod Meridian</option>
                      <option value="vega">Pod Vega</option>
                      <option value="atlas">Pod Atlas</option>
                    </Select>
                  </Field>
                  <Field label="Effective from" htmlFor="ds-date">
                    <Input id="ds-date" type="date" defaultValue="2026-12-14" />
                  </Field>
                  <Field
                    label="Primary process"
                    hint="The process this person covers first."
                    htmlFor="ds-process"
                  >
                    <Select id="ds-process" defaultValue="cs">
                      <option value="cs">Customer Support (CS)</option>
                      <option value="acc">Accounts (ACC)</option>
                      <option value="ret">Retention (RET)</option>
                      <option value="ndr">New Dealer (NDR)</option>
                    </Select>
                  </Field>
                  <Field
                    label="Coverage note"
                    error="A note is required when overriding a weekly off."
                    htmlFor="ds-note"
                    className="md:col-span-2"
                  >
                    <Textarea
                      id="ds-note"
                      aria-invalid="true"
                      placeholder="Add context for the change…"
                      className="border-danger focus-visible:border-danger focus-visible:ring-danger/15"
                    />
                  </Field>
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      Revalidate on save
                    </p>
                    <p className="text-xs text-muted">
                      Conflicts are recomputed after every edit.
                    </p>
                  </div>
                  <Switch
                    checked={revalidate}
                    onCheckedChange={setRevalidate}
                    label={revalidate ? "On" : "Off"}
                  />
                </div>
              </CardContent>
            </Card>
          </Section>

          {/* 04 Cards */}
          <Section
            number="04"
            kicker="Structure"
            title="Cards"
            file="card.tsx"
            description="The workhorse surface: a 1px hairline, a whisper of shadow, and header, content and footer slots."
          >
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Coverage health</CardTitle>
                    <CardDescription>December 2026 · Company</CardDescription>
                  </div>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <CalendarDays aria-hidden="true" className="size-4" />
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between gap-3">
                    <span className="tabular text-2xl font-semibold tracking-tight">
                      96.4%
                    </span>
                    <Badge variant="success" dot>
                      Healthy
                    </Badge>
                  </div>
                  <Progress value={96.4} tone="success" className="mt-4" />
                  <p className="mt-2 text-xs text-muted">
                    53 of 55 operating slots covered
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Open conflicts</CardTitle>
                    <CardDescription>Needs review before publish</CardDescription>
                  </div>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger">
                    <AlertTriangle aria-hidden="true" className="size-4" />
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-2">
                    <span className="tabular text-2xl font-semibold tracking-tight">
                      3
                    </span>
                    <span className="pb-0.5 text-xs text-muted">blocking</span>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded-md border border-line/70 bg-surface-sunken px-2.5 py-2 text-xs text-ink-soft">
                      <span>Coverage gap · Nova</span>
                      <Badge variant="danger">2</Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-md border border-line/70 bg-surface-sunken px-2.5 py-2 text-xs text-ink-soft">
                      <span>Sole resource · Atlas</span>
                      <Badge variant="warning">1</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="flex flex-col">
                <CardHeader>
                  <div>
                    <CardTitle>Published roster</CardTitle>
                    <CardDescription>Version 3 · immutable</CardDescription>
                  </div>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success">
                    <ShieldCheck aria-hidden="true" className="size-4" />
                  </span>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="tabular text-2xl font-semibold tracking-tight">
                    v3
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Published 07 Dec 2026 · 09:42 IST
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <Avatar name="Naomi Cole" size="xs" />
                    <span className="text-xs text-ink-soft">Naomi Cole</span>
                    <span className="text-xs text-muted">· Ops lead</span>
                  </div>
                </CardContent>
                <CardFooter>
                  <span className="text-xs text-muted">No edits allowed</span>
                  <Button size="sm" variant="secondary">
                    View diff
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </Section>

          {/* 05 Table */}
          <Section
            number="05"
            kicker="Dataset"
            title="Table"
            file="table.tsx"
            description="Dense, scannable rows with uppercase micro-headers. Hover states are quiet; status lives in a badge."
          >
            <Card className="overflow-hidden">
              <CardHeader>
                <div>
                  <CardTitle>Team coverage</CardTitle>
                  <CardDescription>
                    A sample of today&apos;s assignments across pods.
                  </CardDescription>
                </div>
                <Button size="sm" variant="secondary">
                  <Plus aria-hidden="true" />
                  Add employee
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <THead>
                    <TR>
                      <TH>Employee</TH>
                      <TH>Pod</TH>
                      <TH>Process</TH>
                      <TH>Status</TH>
                      <TH className="text-right">Shift</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {employees.map((employee) => (
                      <TR key={employee.email}>
                        <TD>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={employee.name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium text-ink">
                                {employee.name}
                              </p>
                              <p className="truncate text-xs text-muted">
                                {employee.email}
                              </p>
                            </div>
                          </div>
                        </TD>
                        <TD className="text-[13px] text-ink-soft">
                          {employee.pod}
                        </TD>
                        <TD>
                          <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft">
                            <span
                              aria-hidden="true"
                              className="size-1.5 rounded-full bg-accent"
                            />
                            {employee.process}
                          </span>
                        </TD>
                        <TD>
                          <Badge variant={employee.variant} dot>
                            {employee.status}
                          </Badge>
                        </TD>
                        <TD className="tabular whitespace-nowrap text-right text-xs text-muted">
                          {employee.shift}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </CardContent>
              <CardFooter>
                <span className="text-xs text-muted">
                  Showing 4 of 36 employees
                </span>
                <Button size="sm" variant="ghost">
                  View all
                  <ChevronRight aria-hidden="true" />
                </Button>
              </CardFooter>
            </Card>
          </Section>

          {/* 06 Progress */}
          <Section
            number="06"
            kicker="Measurement"
            title="Progress"
            file="progress.tsx"
            description="A 6px track for coverage, fairness and budget signals. Labels use tabular numerals."
          >
            <Card>
              <CardContent className="grid gap-5 p-5 sm:grid-cols-2 sm:gap-x-10">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-soft">
                      Coverage health
                    </span>
                    <span className="tabular text-muted">92%</span>
                  </div>
                  <Progress value={92} tone="success" />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-soft">
                      Weekly-off fairness
                    </span>
                    <span className="tabular text-muted">76%</span>
                  </div>
                  <Progress value={76} tone="accent" />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-soft">
                      Overtime budget used
                    </span>
                    <span className="tabular text-muted">18%</span>
                  </div>
                  <Progress value={18} tone="warning" />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-soft">
                      Unresolved gaps
                    </span>
                    <span className="tabular text-muted">9%</span>
                  </div>
                  <Progress value={9} tone="danger" />
                </div>
                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-soft">
                      Roster completeness
                    </span>
                    <span className="text-muted">showLabel</span>
                  </div>
                  <Progress value={87} showLabel />
                </div>
              </CardContent>
            </Card>
          </Section>

          {/* 07 Tabs */}
          <Section
            number="07"
            kicker="Navigation"
            title="Tabs"
            file="tabs.tsx"
            description="Segmented navigation with a raised active pill. Arrow keys move between tabs."
          >
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="company">Company</TabsTrigger>
                <TabsTrigger value="pods">Pods</TabsTrigger>
                <TabsTrigger value="brands">Brands</TabsTrigger>
              </TabsList>

              <TabsContent value="company">
                <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
                  <div className="grid gap-3 sm:grid-cols-4">
                    {[
                      ["Employees", "36", "Across 5 pods"],
                      ["Pods", "5", "1 lead each"],
                      ["Brands", "14", "4 processes"],
                      ["Coverage", "96.4%", "December"],
                    ].map(([label, value, detail]) => (
                      <div
                        key={label}
                        className="rounded-lg bg-surface-sunken p-3.5 ring-1 ring-line/70"
                      >
                        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted">
                          {label}
                        </p>
                        <p className="tabular mt-1.5 text-lg font-semibold tracking-tight">
                          {value}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">{detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="pods">
                <div className="divide-y divide-line rounded-xl border border-line bg-surface shadow-card">
                  {[
                    ["Pod Aurora", "Naomi Cole", "8 members"],
                    ["Pod Meridian", "Dev Kapoor", "7 members"],
                    ["Pod Vega", "Isha Nair", "7 members"],
                  ].map(([pod, lead, count]) => (
                    <div
                      key={pod}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar name={lead} size="sm" />
                        <div>
                          <p className="text-[13px] font-medium text-ink">
                            {pod}
                          </p>
                          <p className="text-[11px] text-muted">
                            Lead · {lead}
                          </p>
                        </div>
                      </div>
                      <Badge variant="neutral">{count}</Badge>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="brands">
                <div className="divide-y divide-line rounded-xl border border-line bg-surface shadow-card">
                  {[
                    ["Nova", "CS · ACC", "365"],
                    ["Orbit", "RET · NDR", "Holiday off"],
                    ["Harbor", "CS", "Sun + holiday off"],
                  ].map(([brand, processes, calendar]) => (
                    <div
                      key={brand}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="text-[13px] font-medium text-ink">
                          {brand}
                        </p>
                        <p className="text-[11px] text-muted">{processes}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{calendar}</Badge>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-3.5 text-muted"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          </Section>

          {/* 08 Overlays */}
          <Section
            number="08"
            kicker="Overlays"
            title="Dialog & sheet"
            file="dialog.tsx · sheet.tsx"
            description="Both lock scroll, trap initial focus, close on Escape or backdrop click, and return focus on dismiss."
          >
            <Card>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13px] font-medium text-ink">
                    Review a change before it lands
                  </p>
                  <p className="mt-0.5 max-w-md text-xs leading-5 text-muted">
                    Dialogs confirm decisions. Sheets hold the full day detail
                    without losing the roster behind it.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setDialogOpen(true)}
                  >
                    <CalendarDays aria-hidden="true" />
                    Open dialog
                  </Button>
                  <Button variant="outline" onClick={() => openSheet("right")}>
                    <Users aria-hidden="true" />
                    Open sheet
                  </Button>
                  <Button variant="ghost" onClick={() => openSheet("bottom")}>
                    Bottom sheet
                  </Button>
                </div>
              </CardContent>
            </Card>
          </Section>

          {/* 09 Avatars & tooltips */}
          <Section
            number="09"
            kicker="Identity"
            title="Avatars & tooltips"
            file="avatar.tsx · tooltip.tsx"
            description="Deterministic pastel initials keep the roster human without photographs. Tooltips are CSS-only."
          >
            <Card className="overflow-hidden">
              <div className="grid divide-y divide-line sm:grid-cols-[1.15fr_1fr] sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                    Sizes
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Avatar name="Priya Sharma" size="xs" />
                      <span className="text-[11px] text-muted">xs</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Avatar name="Arjun Mehta" size="sm" />
                      <span className="text-[11px] text-muted">sm</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Avatar name="Nisha Rao" size="md" />
                      <span className="text-[11px] text-muted">md</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Avatar name="Rohan Iyer" size="lg" />
                      <span className="text-[11px] text-muted">lg</span>
                    </div>
                  </div>
                </div>
                <div className="p-5">
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                    Tooltip
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Tooltip label="Generate this month's roster">
                      <Button
                        size="icon"
                        variant="secondary"
                        aria-label="Generate roster"
                      >
                        <Sparkles aria-hidden="true" />
                      </Button>
                    </Tooltip>
                    <Tooltip label="53 of 55 slots covered" side="bottom">
                      <Badge variant="success" dot>
                        Coverage 96.4%
                      </Badge>
                    </Tooltip>
                    <Tooltip label="3 blocking conflicts require review">
                      <Button variant="ghost">Hover me</Button>
                    </Tooltip>
                  </div>
                </div>
              </div>
            </Card>
          </Section>

          {/* 10 Empty & loading */}
          <Section
            number="10"
            kicker="States"
            title="Empty state & skeleton"
            file="empty-state.tsx · skeleton.tsx"
            description="Empty is an invitation, not an error. Skeletons mirror the row they replace."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <EmptyState
                  icon={<Users aria-hidden="true" />}
                  title="No assignments yet"
                  description="Assign employees to a brand process to start building coverage requirements."
                  action={
                    <Button size="sm" variant="secondary">
                      <Plus aria-hidden="true" />
                      Add assignment
                    </Button>
                  }
                />
              </Card>

              <Card>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-center gap-3 py-1.5">
                      <Skeleton className="size-8 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-36" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                  ))}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <Skeleton className="h-14" />
                    <Skeleton className="h-14" />
                    <Skeleton className="h-14" />
                  </div>
                </CardContent>
              </Card>
            </div>
          </Section>
        </div>

        <footer className="mt-20 flex flex-col gap-2 border-t border-line pt-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Rosterly design system · private QA surface</span>
          <span className="tabular">
            Tailwind v4 · Inter · 14px base · 2px focus ring
          </span>
        </footer>
      </main>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Approve leave request"
        description="Priya Sharma · 14 Dec 2026 · Planned leave"
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialogOpen(false)}>Approve leave</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2.5 rounded-lg border border-warning/25 bg-warning-soft p-3">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-warning"
            />
            <p className="text-xs leading-5 text-warning">
              Approving this leave creates a coverage gap for Brand Nova · CS on
              14 Dec. The engine will suggest a backup before publishing.
            </p>
          </div>
          <Field label="Backup employee" htmlFor="ds-backup">
            <Select id="ds-backup" defaultValue="arjun">
              <option value="arjun">Arjun Mehta · Pod Meridian</option>
              <option value="nisha">Nisha Rao · Pod Vega</option>
              <option value="none">Leave uncovered for now</option>
            </Select>
          </Field>
          <Field
            label="Decision note"
            hint="Visible to the pod lead and in the audit log."
            htmlFor="ds-decision"
          >
            <Textarea
              id="ds-decision"
              placeholder="Explain the coverage decision…"
            />
          </Field>
        </div>
      </Dialog>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        side={sheetSide}
        width="md"
        title="Day detail — 14 Dec"
        description="Brand Nova · Customer Support · 2 of 2 required"
        footer={
          <>
            <Button variant="ghost" onClick={() => setSheetOpen(false)}>
              Dismiss
            </Button>
            <Button onClick={() => setSheetOpen(false)}>
              Review conflicts
              <ChevronRight aria-hidden="true" />
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-lg border border-line bg-surface-sunken px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs text-ink-soft">
              <CalendarDays aria-hidden="true" className="size-4 text-muted" />
              Monday, 14 December 2026
            </div>
            <Badge variant="success" dot>
              Covered
            </Badge>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
              On shift
            </p>
            <div className="divide-y divide-line rounded-lg border border-line">
              {[
                ["Priya Sharma", "Customer Support · 09:00 – 18:00", "Working"],
                ["Arjun Mehta", "Customer Support · 12:00 – 21:00", "Working"],
              ].map(([name, detail, status]) => (
                <div
                  key={name}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={name} size="sm" />
                    <div>
                      <p className="text-[13px] font-medium text-ink">{name}</p>
                      <p className="text-[11px] text-muted">{detail}</p>
                    </div>
                  </div>
                  <Badge variant="success" dot>
                    {status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
              Suggested fix
            </p>
            <div className="rounded-lg border border-accent/20 bg-accent-soft/60 p-3.5">
              <div className="flex items-start gap-2.5">
                <Sparkles
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-accent"
                />
                <div>
                  <p className="text-[13px] font-medium text-ink">
                    Move Nisha Rao&apos;s weekly off to 15 Dec
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Nisha is a secondary cover for this process and is not the
                    sole resource for any brand that day. No blocking conflicts
                    are introduced.
                  </p>
                  <Button size="sm" variant="secondary" className="mt-3">
                    Apply suggestion
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-line px-3 py-2.5">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted"
            />
            <p className="text-[11px] leading-5 text-muted">
              Changes revalidate instantly. Publishing is always a human
              decision and creates an immutable version.
            </p>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
