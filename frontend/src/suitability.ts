import type { Source } from "./metadata";

export type SuitabilityStatus = "met" | "review" | "unmet";
export type SuitabilityCriterion = "access" | "license" | "format" | "task";
export type SuitabilityTask =
  "none" | "classification" | "regression" | "exploration";

export interface SuitabilityNeeds {
  openAccess: boolean;
  declaredLicense: boolean;
  format: "any" | "csv" | "json" | "parquet";
  task: SuitabilityTask;
}

export interface SuitabilityFinding {
  criterion: SuitabilityCriterion;
  status: SuitabilityStatus;
  evidence: string;
}

export const defaultSuitabilityNeeds: SuitabilityNeeds = {
  openAccess: true,
  declaredLicense: true,
  format: "any",
  task: "none",
};

function unique(values: (string | null | undefined)[]): string[] {
  return [
    ...new Set(
      values
        .map((value) => value?.trim())
        .filter((value): value is string => !!value),
    ),
  ];
}

function formatOf(
  file: NonNullable<Source["distributions"]>[number],
): string | null {
  const explicit = file.format?.trim().toLowerCase().replace(/^\./, "");
  if (explicit) {
    for (const known of ["csv", "json", "parquet", "tsv"]) {
      if (explicit === known || explicit.endsWith(`/${known}`)) return known;
    }
    return explicit;
  }
  const suffix = file.name?.match(
    /\.(csv|json|parquet|tsv|xlsx|zip|txt)$/i,
  )?.[1];
  return suffix?.toLowerCase() ?? null;
}

export function assessSuitability(
  sources: Source[],
  needs: SuitabilityNeeds,
): SuitabilityFinding[] {
  const findings: SuitabilityFinding[] = [];
  if (needs.openAccess) {
    const values = unique(sources.map((source) => source.access));
    const open = values.filter((value) => /^(open|open access)$/i.test(value));
    findings.push({
      criterion: "access",
      status:
        values.length === 0 ||
        sources.some((source) => !source.access) ||
        (open.length > 0 && open.length < values.length)
          ? "review"
          : open.length === values.length
            ? "met"
            : "unmet",
      evidence: sources
        .filter((source) => source.access)
        .map((source) => `${source.source}: ${source.access}`)
        .join(" · "),
    });
  }
  if (needs.declaredLicense) {
    const values = unique(sources.map((source) => source.license));
    findings.push({
      criterion: "license",
      status:
        values.length === 1 && sources.every((source) => !!source.license)
          ? "met"
          : "review",
      evidence: sources
        .filter((source) => source.license)
        .map((source) => `${source.source}: ${source.license}`)
        .join(" · "),
    });
  }
  if (needs.format !== "any") {
    const values = unique(
      sources.flatMap((source) =>
        (source.distributions ?? []).map((file) => formatOf(file)),
      ),
    );
    findings.push({
      criterion: "format",
      status:
        values.length === 0
          ? "review"
          : values.includes(needs.format)
            ? "met"
            : "unmet",
      evidence: sources
        .flatMap((source) =>
          (source.distributions ?? []).map((file) =>
            formatOf(file)
              ? `${source.source}: ${file.name ?? formatOf(file)} (${formatOf(file)})`
              : null,
          ),
        )
        .filter(Boolean)
        .join(" · "),
    });
  }
  if (needs.task !== "none") {
    findings.push({ criterion: "task", status: "review", evidence: "" });
  }
  return findings;
}

export function overallSuitability(
  findings: SuitabilityFinding[],
): SuitabilityStatus | "unconfigured" {
  if (findings.length === 0) return "unconfigured";
  if (findings.some((finding) => finding.status === "unmet")) return "unmet";
  if (findings.some((finding) => finding.status === "review")) return "review";
  return "met";
}
