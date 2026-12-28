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
import { files, isoDate, nonNegative, orUndefined, positive, required } from "@/lib/validation";
import { generateProjectCode, projectService, type ProjectInput } from "@/services";
import type { LandUnit, Project, ProjectStatus } from "@/types";

const schema = z
  .object({
    name: required("Enter a project name"),
    code: required("Enter a project code"),
    type: required("Choose a project type"),
    description: z.string(),
    cover: files,
    status: z.custom<ProjectStatus>(),
    managerId: z.string(),
    division: required("Choose a division"),
    district: required("Choose a district"),
    upazila: required("Choose an upazila or thana"),
    union: z.string(),
    area: z.string(),
    address: required("Enter the site address"),
    latitude: z.number({ error: "Enter a number" }).min(20, "Outside Bangladesh").max(27, "Outside Bangladesh").optional(),
    longitude: z.number({ error: "Enter a number" }).min(88, "Outside Bangladesh").max(93, "Outside Bangladesh").optional(),
    landArea: positive("Enter the land area"),
    landUnit: z.custom<LandUnit>(),
    purchasePrice: nonNegative(),
    registrationCost: nonNegative(),
    developmentCost: nonNegative(),
    ownership: z.string(),
    landDocuments: files,
    budgetLand: nonNegative(),
    budgetConstruction: positive("Enter the construction estimate"),
    budgetAdditional: nonNegative(),
    initialInvestment: nonNegative(),
    investmentNotes: z.string(),
    startDate: isoDate("Choose a start date"),
    expectedEndDate: isoDate("Choose an expected completion date"),
    actualEndDate: z.string(),
  })
  .superRefine((value, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    if (value.expectedEndDate < value.startDate) issue("expectedEndDate", "Completion is before the start date");
    if (value.actualEndDate && value.actualEndDate < value.startDate) issue("actualEndDate", "Completion is before the start date");
    if (value.status === "completed" && !value.actualEndDate) issue("actualEndDate", "A completed project needs its completion date");
    if ((value.latitude === undefined) !== (value.longitude === undefined)) issue(value.latitude === undefined ? "latitude" : "longitude", "Enter both coordinates, or neither");
  });

type Values = z.infer<typeof schema>;

export function EditProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { books } = useApp();
  const project = books.projects.get(id);
  return project ? <ProjectForm project={project} /> : <NotFound what="project" href="/projects" back="All projects" />;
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

  const refreshCode = () => {
    if (project) return;
    const { district, type } = getValues();
    if (district && type) setValue("code", generateProjectCode(district, type), { shouldValidate: true });
  };
  /** The land estimate follows its parts until someone overrides it. */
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
        project ? "Project saved" : "Project created",
      );
      if (saved) router.push(`/projects/${id}`);
    },
    (errors) => toast.error(`${Object.keys(errors).length} ${Object.keys(errors).length === 1 ? "field needs" : "fields need"} attention before this can be saved.`),
  );

  if (!can("projects", project ? "edit" : "create")) return <NotFound what="form" href="/projects" back="All projects" />;

  return (
    <form noValidate onSubmit={submit}>
      <PageHeader title={project ? `Edit ${project.name}` : "Create project"} description={project ? undefined : "The ten construction stages are added for you once the project is created."} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel>
          <FormSection title="Basic information">
            <TextField control={control} name="name" label="Project name" className="sm:col-span-2" />
            <SelectField control={control} name="type" label="Project type" options={asOptions(settings.projectTypes)} onSelect={refreshCode} />
            <TextField control={control} name="code" label="Project code" hint={project ? undefined : "Filled in from the district and type. You can change it."} />
            <SelectField control={control} name="status" label="Project status" options={PROJECT_STATUSES} />
            <SelectField control={control} name="managerId" label="Project manager" optional clearable placeholder="Not assigned" options={options.employees.filter((option) => books.employees.get(option.value)?.designation === "Project Manager")} />
            <TextareaField control={control} name="description" label="Project description" optional className="sm:col-span-2" />
            <FileField control={control} name="cover" label="Cover image" optional accept={IMAGE_TYPES} prompt="Choose or drop an image" hint="Without one, an elevation is drawn from the type and progress." className="sm:col-span-2" />
          </FormSection>
          <LocationSection control={control} setValue={setValue} onDistrict={refreshCode} />
          <FormSection title="Land information">
            <NumberField control={control} name="landArea" label="Total land area" />
            <SelectField control={control} name="landUnit" label="Measurement unit" options={asOptions(LAND_UNITS)} />
            <NumberField control={control} name="purchasePrice" label="Land purchase price" suffix={settings.currency.code} />
            <NumberField control={control} name="registrationCost" label="Land registration cost" suffix={settings.currency.code} />
            <NumberField control={control} name="developmentCost" label="Land development cost" suffix={settings.currency.code} hint="Filling, boundary and access work." />
            <TextareaField control={control} name="ownership" label="Ownership information" optional className="sm:col-span-2" />
            <FileField control={control} name="landDocuments" label="Land documents" optional multiple accept={DOCUMENT_FILES} prompt="Choose or drop deeds and khatians" className="sm:col-span-2" />
          </FormSection>
          <FormSection title="Financial information" description="These are estimates. Actual land and construction costs are recorded as expenses.">
            <div>
              <NumberField control={control} name="budgetLand" label="Estimated land cost" suffix={settings.currency.code} />
              <Button type="button" variant="link" size="sm" className="mt-0.5 h-auto p-0" onClick={() => setValue("budgetLand", landTotal(), { shouldValidate: true })}>
                Use the land costs above
              </Button>
            </div>
            <NumberField control={control} name="budgetConstruction" label="Estimated construction cost" suffix={settings.currency.code} />
            <NumberField control={control} name="budgetAdditional" label="Additional estimated costs" suffix={settings.currency.code} />
            {!project && <NumberField control={control} name="initialInvestment" label="Initial investment" suffix={settings.currency.code} hint="Recorded as the first construction investment." />}
            <TextareaField control={control} name="investmentNotes" label="Investment notes" optional rows={2} className="sm:col-span-2" />
          </FormSection>
          <FormSection title="Timeline">
            <TextField control={control} name="startDate" label="Project start date" type="date" />
            <TextField control={control} name="expectedEndDate" label="Expected completion date" type="date" />
            <TextField control={control} name="actualEndDate" label="Actual completion date" type="date" optional />
          </FormSection>
        </Panel>
        <BudgetSummary control={control} />
      </div>
      <div className="sticky bottom-14 z-20 mt-4 flex items-center justify-end gap-2 rounded-md border bg-card px-4 py-3 lg:bottom-3">
        {formState.isDirty && <span className="mr-auto text-[0.8125rem] text-muted-foreground">Unsaved changes</span>}
        <Button type="button" variant="outline" disabled={pending} onClick={() => router.push(project ? `/projects/${project.id}` : "/projects")}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving" : project ? "Save project" : "Create project"}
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
    <FormSection title="Location">
      <SelectField
        control={control}
        name="division"
        label="Division"
        options={asOptions(divisions)}
        onSelect={() => {
          setValue("district", "");
          setValue("upazila", "");
        }}
      />
      <SelectField
        control={control}
        name="district"
        label="District"
        disabled={!division}
        placeholder={division ? "Choose a district" : "Choose a division first"}
        options={asOptions(districtsOf(division))}
        onSelect={() => {
          setValue("upazila", "");
          onDistrict();
        }}
      />
      <SelectField control={control} name="upazila" label="Upazila or thana" disabled={!district} placeholder={district ? "Choose an upazila" : "Choose a district first"} options={asOptions(upazilasOf(division, district, settings.customUpazilas))} />
      <TextField control={control} name="union" label="Union or municipality" optional />
      <TextField control={control} name="area" label="Area or village" optional className="sm:col-span-2" />
      <TextareaField control={control} name="address" label="Detailed address" rows={2} className="sm:col-span-2" />
      <NumberField control={control} name="latitude" label="Latitude" optional hint="e.g. 23.4607" />
      <NumberField control={control} name="longitude" label="Longitude" optional hint="e.g. 91.1809" />
    </FormSection>
  );
}

function BudgetSummary({ control }: { control: Control<Values> }) {
  const { fmt } = useApp();
  const [land, construction, additional] = useWatch({ control, name: ["budgetLand", "budgetConstruction", "budgetAdditional"] }).map((value) => value || 0);
  return (
    <Panel title="Total project budget" className="xl:sticky xl:top-17">
      <p className="text-2xl font-semibold" aria-live="polite">
        {fmt.money(land + construction + additional)}
      </p>
      <div className="mt-3 border-t pt-3">
        <DetailList
          items={[
            { label: "Land", value: fmt.money(land) },
            { label: "Construction", value: fmt.money(construction) },
            { label: "Additional", value: fmt.money(additional) },
          ]}
        />
      </div>
    </Panel>
  );
}
