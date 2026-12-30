"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { asOptions } from "@/components/forms/fields";
import { Combobox } from "@/components/shared/combobox";
import { confirm } from "@/components/shared/confirm";
import { NOTIFICATION_KINDS } from "@/components/shared/notification-row";
import { Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DIVISIONS, districtsOf, upazilasOf } from "@/data/locations";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { plural } from "@/lib/format";
import { settingsService } from "@/services";
import type { NotificationKind, Settings } from "@/types";
import { t } from "@/i18n";
import { ListEditor } from "./list-editor";

export function ProjectTypeSection() {
  const { db, settings, can } = useApp();
  const { run } = useAction();
  const used = new Set(db.projects.map((project) => project.type));
  return (
    <Panel title={t("Project types")} description={t("Offered when creating a project. A type in use cannot be removed.")}>
      <ListEditor values={settings.projectTypes} itemName={t("project type")} locked={!can("settings", "edit")} blocked={(value) => (used.has(value) ? t("in use") : undefined)} onChange={(projectTypes) => run(() => settingsService.update({ projectTypes }), t("Project types updated"))} />
    </Panel>
  );
}

export function LocationSection() {
  const { db, settings, can } = useApp();
  const { pending, run } = useAction();
  const [division, setDivision] = useState(settings.divisions[0] ?? DIVISIONS[0]);
  const [district, setDistrict] = useState(districtsOf(division)[0]);
  const locked = !can("settings", "edit");
  const custom = settings.customUpazilas[district] ?? [];
  const inUse = new Set(db.projects.filter((project) => project.location.district === district).map((project) => project.location.upazila));
  return (
    <div className="grid grid-cols-1 gap-4">
      <Panel title={t("Divisions you work in")} description={t("Only these are offered when creating a project. Bangladesh is the default country.")}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {DIVISIONS.map((name) => {
            const on = settings.divisions.includes(name);
            return (
              <li key={name}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2">
                  <Checkbox
                    checked={on}
                    disabled={locked || pending || (on && settings.divisions.length === 1)}
                    onCheckedChange={() => void run(() => settingsService.update({ divisions: on ? settings.divisions.filter((item) => item !== name) : [...settings.divisions, name].sort() }), t("Divisions updated"))}
                  />
                  <span className="flex-1">{t(name)}</span>
                  <span className="text-xs text-muted-foreground">{plural(districtsOf(name).length, "district")}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title={t("Extra upazilas and thanas")} description={t("Add a place that is missing from the built-in list.")}>
        <div className="mb-4 flex flex-wrap gap-2">
          <Combobox
            label={t("Division")}
            className="w-44"
            value={division}
            onChange={(value) => {
              setDivision(value);
              setDistrict(districtsOf(value)[0]);
            }}
            options={asOptions(DIVISIONS)}
          />
          <Combobox label={t("District")} className="w-44" value={district} onChange={setDistrict} options={asOptions(districtsOf(division))} />
        </div>
        <ListEditor
          key={district}
          values={custom}
          itemName={t("upazila or thana")}
          locked={locked}
          blocked={(value) => (inUse.has(value) ? t("in use") : undefined)}
          onChange={(values) => run(() => settingsService.update({ customUpazilas: { ...settings.customUpazilas, [district]: values } }), t("Locations updated"))}
        />
        <p className="mt-4 text-[0.8125rem] text-muted-foreground">
          {t("Built in for {0}: {1}", t(district), upazilasOf(division, district).map((name) => t(name)).join(", "))}
        </p>
      </Panel>
    </div>
  );
}

type Rules = Settings["notifications"];

export function NotificationSection() {
  const { settings, can } = useApp();
  const { run } = useAction();
  const locked = !can("settings", "edit");
  const rules = settings.notifications;
  const save = (patch: Partial<Rules>) => void run(() => settingsService.update({ notifications: { ...rules, ...patch } }), t("Preferences saved"));
  return (
    <div className="grid grid-cols-1 gap-4">
      <Panel title={t("What to notify about")} flush>
        <ul className="divide-y">
          {(Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).map((kind) => (
            <li key={kind} className="flex items-center justify-between gap-4 px-4 py-3">
              <Label htmlFor={`notify-${kind}`} className="block">
                <span className="block">{NOTIFICATION_KINDS[kind].label}</span>
                <span className="mt-0.5 block text-[0.8125rem] font-normal text-muted-foreground">{NOTIFICATION_KINDS[kind].hint}</span>
              </Label>
              <Switch id={`notify-${kind}`} checked={rules.enabled[kind]} disabled={locked} onCheckedChange={(on) => save({ enabled: { ...rules.enabled, [kind]: on } })} />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t("When to notify")}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <RuleField label={t("Budget alert at")} suffix={t("% spent")} value={rules.budgetThreshold} min={10} max={100} disabled={locked} onSave={(budgetThreshold) => save({ budgetThreshold })} />
          <RuleField label={t("Payments due within")} suffix={t("days")} value={rules.dueWithinDays} min={1} max={90} disabled={locked} onSave={(dueWithinDays) => save({ dueWithinDays })} />
          <RuleField label={t("Project deadlines within")} suffix={t("days")} value={rules.deadlineWithinDays} min={1} max={365} disabled={locked} onSave={(deadlineWithinDays) => save({ deadlineWithinDays })} />
        </div>
      </Panel>
    </div>
  );
}

/** Saves when the field loses focus or Enter is pressed. Out-of-range values snap to the limit. */
function RuleField({ label, suffix, value, min, max, disabled, onSave }: { label: string; suffix: string; value: number; min: number; max: number; disabled?: boolean; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const id = `rule-${label.replaceAll(" ", "-").toLowerCase()}`;
  const commit = () => {
    const next = draft.trim() === "" || Number.isNaN(Number(draft)) ? value : Math.min(max, Math.max(min, Math.round(Number(draft))));
    setDraft(String(next));
    if (next !== value) onSave(next);
  };
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-[0.8125rem]">
        {label}
      </Label>
      <div className="relative">
        <Input id={id} type="number" inputMode="numeric" value={draft} min={min} max={max} disabled={disabled} className="num pr-16" onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );
}

export function DataSection() {
  const { db, can } = useApp();
  return (
    <Panel title={t("Sample data")} description={t("Made-up records for trying the app out before real work starts.")}>
      <p>
        {t("Currently holding {0}, {1} and {2}.", plural(db.projects.length, "project"), plural(db.expenses.length, "expense"), plural(db.payments.length, "payment"))}
      </p>
      <Button
        className="mt-4"
        variant="outline"
        disabled={!can("settings", "delete") || !db.session.sampleReset}
        onClick={() =>
          confirm({
            title: t("Restore the sample data?"),
            description: t("Every project, bill, payment, file and other record in the database is deleted, for everyone, and the original sample records come back. This cannot be undone."),
            confirmLabel: t("Restore sample data"),
            success: t("Sample data restored"),
            action: () => settingsService.restoreSampleData(),
          })
        }
      >
        <RotateCcw />{" "}{t("Restore sample data")}
      </Button>
      {!db.session.sampleReset && <p className="mt-2 text-[0.8125rem] text-muted-foreground">{t("Switched off on this server, so real records cannot be deleted by mistake.")}</p>}
    </Panel>
  );
}
