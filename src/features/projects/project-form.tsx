"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useParams, useRouter } from "next/navigation";
import { type Control, useForm, type UseFormSetValue, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { asOptions, DOCUMENT_FILES, FileField, IMAGE_TYPES, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSection } from "@/components/forms/form-sheet";
import { NotFound } from "@/components/shared/not-found";
import { DetailList, PageHeader, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { LAND_UNITS, PROJECT_STATUSES } from "@/config/constants";
import { districtsOf, upazilasOf } from "@/data/locations";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { today } from "@/lib/dates";
import { useUploading } from "@/lib/files";
import { files, isoDate, nonNegative, orUndefined, positive, quantity, required } from "@/lib/validation";
import { generateProjectCode, projectService, type ProjectInput } from "@/services";
import { t } from "@/i18n";
import type { LandUnit, Project, ProjectStatus } from "@/types";

const schema = z
  .object({
    name: required(t("Enter a project name")),
    code: required(t("Enter a project code")),
    type: required(t("Choose a project type")),
    description: z.string(),
    cover: files,
    status: z.custom<ProjectStatus>(),
    managerId: z.string(),
    division: required(t("Choose a division")),
    district: required(t("Choose a district")),
    upazila: required(t("Choose an upazila or thana")),
    union: z.string(),
    area: z.string(),
    address: required(t("Enter the site address")),
    latitude: z.number({ error: t("Enter a number") }).min(20, t("Outside Bangladesh")).max(27, t("Outside Bangladesh")).optional(),
    longitude: z.number({ error: t("Enter a number") }).min(88, t("Outside Bangladesh")).max(93, t("Outside Bangladesh")).optional(),
    landArea: quantity(t("Enter the land area")),
    landUnit: z.custom<LandUnit>(),
    purchasePrice: nonNegative(),
    registrationCost: nonNegative(),
    developmentCost: nonNegative(),
    ownership: z.string(),
    landDocuments: files,
    budgetLand: nonNegative(),
    budgetConstruction: positive(t("Enter the construction estimate")),
    budgetAdditional: nonNegative(),
    initialInvestment: nonNegative(),
    investmentNotes: z.string(),
    startDate: isoDate(t("Choose a start date")),
    expectedEndDate: isoDate(t("Choose an expected completion date")),
    actualEndDate: z.string(),
  })
  .superRefine((value, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    if (value.expectedEndDate < value.startDate) issue("expectedEndDate", t("Completion is before the start date"));
    if (value.actualEndDate && value.actualEndDate < value.startDate) issue("actualEndDate", t("Completion is before the start date"));
    if (value.status === "completed" && !value.actualEndDate) issue("actualEndDate", t("A completed project needs its completion date"));
    if ((value.latitude === undefined) !== (value.longitude === undefined)) issue(value.latitude === undefined ? "latitude" : "longitude", t("Enter both coordinates, or neither"));
  });

type Values = z.infer<typeof schema>;

export function EditProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { books } = useApp();
  const project = books.projects.get(id);
  return project ? <ProjectForm project={project} /> : <NotFound what={t("project")} href="/projects" back={t("All projects")} />;
}

function toInput(values: Values): ProjectInput {
  return {
    code: values.code.toUpperCase(),
    name: values.name,
    type: values.type,
    description: values.description.trim(),
    cover: values.cover[0],
    status: values.status,
    location: {
      division: values.division,
      district: values.district,
      upazila: values.upazila,
      union: values.union.trim(),
      area: values.area.trim(),
      address: values.address,
      latitude: values.latitude,
      longitude: values.longitude,
    },
    land: {
      area: values.landArea,
      unit: values.landUnit,
      purchasePrice: values.purchasePrice,
      registrationCost: values.registrationCost,
      developmentCost: values.developmentCost,
      ownership: values.ownership.trim(),
      documents: values.landDocuments,
    },
    budget: { land: values.budgetLand, construction: values.budgetConstruction, additional: values.budgetAdditional },
    investmentNotes: values.investmentNotes.trim(),
    startDate: values.startDate,
    expectedEndDate: values.expectedEndDate,
    actualEndDate: orUndefined(values.actualEndDate),
    managerId: orUndefined(values.managerId),
  };
}

export function ProjectForm({ project }: { project?: Project }) {
  const { settings, books, can } = useApp();
  const options = useOptions();
  const router = useRouter();
  const { pending, run } = useAction();
  const uploading = useUploading();
  const { control, handleSubmit, setValue, getValues, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: project?.name ?? "",
      code: project?.code ?? "",
      type: project?.type ?? "",
      description: project?.description ?? "",
      cover: project?.cover ? [project.cover] : [],
      status: project?.status ?? "planning",
      managerId: project?.managerId ?? "",
      division: project?.location.division ?? "",
      district: project?.location.district ?? "",
      upazila: project?.location.upazila ?? "",
      union: project?.location.union ?? "",
      area: project?.location.area ?? "",
      address: project?.location.address ?? "",
      latitude: project?.location.latitude,
      longitude: project?.location.longitude,
      landArea: project?.land.area,
      landUnit: project?.land.unit ?? settings.landUnit,
      purchasePrice: project?.land.purchasePrice ?? 0,
      registrationCost: project?.land.registrationCost ?? 0,
      developmentCost: project?.land.developmentCost ?? 0,
      ownership: project?.land.ownership ?? "",
      landDocuments: project?.land.documents ?? [],
      budgetLand: project?.budget.land ?? 0,
      budgetConstruction: project?.budget.construction,
      budgetAdditional: project?.budget.additional ?? 0,
      initialInvestment: 0,
      investmentNotes: project?.investmentNotes ?? "",
      startDate: project?.startDate ?? today(),
      expectedEndDate: project?.expectedEndDate ?? "",
      actualEndDate: project?.actualEndDate ?? "",
    },
  });

  const refreshCode = async () => {
    const { district, type } = getValues();
    if (project || !district || !type) return;
    try {
      const code = await generateProjectCode(district, type);
      const now = getValues();
      if (now.district === district && now.type === type) setValue("code", code, { shouldValidate: true });
    } catch {
      // It is only a suggestion; the field can be typed in.
    }
  };
  const landTotal = () => {
    const { purchasePrice, registrationCost, developmentCost } = getValues();
    return (purchasePrice || 0) + (registrationCost || 0) + (developmentCost || 0);
  };

  const submit = handleSubmit(
    async (values) => {
      let id = project?.id;
      const saved = await run(
        async () => {
          if (project) await projectService.update(project.id, toInput(values));
          else id = (await projectService.create(toInput(values), values.initialInvestment)).id;
        },
        project ? t("Project saved") : t("Project created"),
      );
      if (saved) router.push(`/projects/${id}`);
    },
    (errors) => toast.error(Object.keys(errors).length === 1 ? t("1 field needs attention before this can be saved.") : t("{0} fields need attention before this can be saved.", Object.keys(errors).length)),
  );

  if (!can("projects", project ? "edit" : "create")) return <NotFound what={t("form")} href="/projects" back={t("All projects")} />;

  return (
    <form noValidate onSubmit={submit}>
      <PageHeader title={project ? t("Edit {0}", project.name) : t("Create project")} description={project ? undefined : t("The ten construction stages are added for you once the project is created.")} />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel>
          <FormSection title={t("Basic information")}>
            <TextField control={control} name="name" label={t("Project name")} className="sm:col-span-2" />
            <SelectField control={control} name="type" label={t("Project type")} options={asOptions(settings.projectTypes)} onSelect={() => void refreshCode()} />
            <TextField control={control} name="code" label={t("Project code")} hint={project ? undefined : t("Filled in from the district and type. You can change it.")} />
            <SelectField control={control} name="status" label={t("Project status")} options={PROJECT_STATUSES} />
            <SelectField control={control} name="managerId" label={t("Project manager")} optional clearable placeholder={t("Not assigned")} options={options.employees.filter((option) => books.employees.get(option.value)?.designation === "Project Manager")} />
            <TextareaField control={control} name="description" label={t("Project description")} optional className="sm:col-span-2" />
            <FileField control={control} name="cover" label={t("Cover image")} optional accept={IMAGE_TYPES} prompt={t("Choose or drop an image")} hint={t("Without one, an elevation is drawn from the type and progress.")} className="sm:col-span-2" />
          </FormSection>
          <LocationSection control={control} setValue={setValue} onDistrict={() => void refreshCode()} />
          <FormSection title={t("Land information")}>
            <NumberField control={control} name="landArea" label={t("Total land area")} />
            <SelectField control={control} name="landUnit" label={t("Measurement unit")} options={asOptions(LAND_UNITS)} />
            <NumberField control={control} name="purchasePrice" label={t("Land purchase price")} suffix={settings.currency.code} />
            <NumberField control={control} name="registrationCost" label={t("Land registration cost")} suffix={settings.currency.code} />
            <NumberField control={control} name="developmentCost" label={t("Land development cost")} suffix={settings.currency.code} hint={t("Filling, boundary and access work.")} />
            <TextareaField control={control} name="ownership" label={t("Ownership information")} optional className="sm:col-span-2" />
            <FileField control={control} name="landDocuments" label={t("Land documents")} optional multiple accept={DOCUMENT_FILES} prompt={t("Choose or drop deeds and khatians")} className="sm:col-span-2" />
          </FormSection>
          <FormSection title={t("Financial information")} description={t("These are estimates. Actual land and construction costs are recorded as expenses.")}>
            <div>
              <NumberField control={control} name="budgetLand" label={t("Estimated land cost")} suffix={settings.currency.code} />
              <Button type="button" variant="link" size="sm" className="mt-0.5 h-auto p-0" onClick={() => setValue("budgetLand", landTotal(), { shouldValidate: true })}>
                {t("Use the land costs above")}
              </Button>
            </div>
            <NumberField control={control} name="budgetConstruction" label={t("Estimated construction cost")} suffix={settings.currency.code} />
            <NumberField control={control} name="budgetAdditional" label={t("Additional estimated costs")} suffix={settings.currency.code} />
            {!project && <NumberField control={control} name="initialInvestment" label={t("Initial investment")} suffix={settings.currency.code} hint={t("Recorded as the first construction investment.")} />}
            <TextareaField control={control} name="investmentNotes" label={t("Investment notes")} optional rows={2} className="sm:col-span-2" />
          </FormSection>
          <FormSection title={t("Timeline")}>
            <TextField control={control} name="startDate" label={t("Project start date")} type="date" />
            <TextField control={control} name="expectedEndDate" label={t("Expected completion date")} type="date" />
            <TextField control={control} name="actualEndDate" label={t("Actual completion date")} type="date" optional />
          </FormSection>
        </Panel>
        <BudgetSummary control={control} />
      </div>
      <div className="sticky bottom-14 z-20 mt-4 flex items-center justify-end gap-2 rounded-md border bg-card px-4 py-3 lg:bottom-3">
        {formState.isDirty && <span className="mr-auto text-[0.8125rem] text-muted-foreground">{t("Unsaved changes")}</span>}
        <Button type="button" variant="outline" disabled={pending} onClick={() => router.push(project ? `/projects/${project.id}` : "/projects")}>
          {t("Cancel")}
        </Button>
        <Button type="submit" disabled={pending || uploading}>
          {pending ? t("Saving") : project ? t("Save project") : t("Create project")}
        </Button>
      </div>
    </form>
  );
}

function LocationSection({ control, setValue, onDistrict }: { control: Control<Values>; setValue: UseFormSetValue<Values>; onDistrict: () => void }) {
  const { settings } = useApp();
  const [division, district] = useWatch({ control, name: ["division", "district"] });
  // A division switched off in Settings must still show for projects already in it.
  const divisions = [...new Set([...settings.divisions, ...(division ? [division] : [])])].sort();
  return (
    <FormSection title={t("Location")}>
      <SelectField
        control={control}
        name="division"
        label={t("Division")}
        options={asOptions(divisions)}
        onSelect={() => {
          setValue("district", "");
          setValue("upazila", "");
        }}
      />
      <SelectField
        control={control}
        name="district"
        label={t("District")}
        disabled={!division}
        placeholder={division ? t("Choose a district") : t("Choose a division first")}
        options={asOptions(districtsOf(division))}
        onSelect={() => {
          setValue("upazila", "");
          onDistrict();
        }}
      />
      <SelectField control={control} name="upazila" label={t("Upazila or thana")} disabled={!district} placeholder={district ? t("Choose an upazila") : t("Choose a district first")} options={asOptions(upazilasOf(division, district, settings.customUpazilas))} />
      <TextField control={control} name="union" label={t("Union or municipality")} optional />
      <TextField control={control} name="area" label={t("Area or village")} optional className="sm:col-span-2" />
      <TextareaField control={control} name="address" label={t("Detailed address")} rows={2} className="sm:col-span-2" />
      <NumberField control={control} name="latitude" label={t("Latitude")} optional hint={t("e.g. {0}", "23.4607")} />
      <NumberField control={control} name="longitude" label={t("Longitude")} optional hint={t("e.g. {0}", "91.1809")} />
    </FormSection>
  );
}

function BudgetSummary({ control }: { control: Control<Values> }) {
  const { fmt } = useApp();
  const [land, construction, additional] = useWatch({ control, name: ["budgetLand", "budgetConstruction", "budgetAdditional"] }).map((value) => value || 0);
  return (
    <Panel title={t("Total project budget")} className="xl:sticky xl:top-17">
      <p className="text-2xl font-semibold" aria-live="polite">
        {fmt.money(land + construction + additional)}
      </p>
      <div className="mt-3 border-t pt-3">
        <DetailList
          items={[
            { label: t("Land"), value: fmt.money(land) },
            { label: t("Construction"), value: fmt.money(construction) },
            { label: t("Additional"), value: fmt.money(additional) },
          ]}
        />
      </div>
    </Panel>
  );
}
