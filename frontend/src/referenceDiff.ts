import type { Source } from "./metadata";

export interface MetadataChange {
  field:
    | "title"
    | "doi"
    | "version"
    | "license"
    | "access"
    | "description"
    | "files";
  before: string | null;
  after: string | null;
}

function filesOf(source: Source): string | null {
  const files = (source.distributions ?? []).map((file) =>
    [
      file.name ?? "",
      file.size_bytes ?? "",
      file.checksum ?? "",
      file.access ?? "",
    ].join(" | "),
  );
  return files.length ? files.sort().join("\n") : null;
}

export function referenceChanges(
  saved: Source,
  current: Source,
): MetadataChange[] {
  const fields = [
    "title",
    "doi",
    "version",
    "license",
    "access",
    "description",
  ] as const;
  const changes: MetadataChange[] = [];
  for (const field of fields) {
    const before = saved[field]?.trim() || null;
    const after = current[field]?.trim() || null;
    if (before !== after) changes.push({ field, before, after });
  }
  const before = filesOf(saved);
  const after = filesOf(current);
  if (before !== after) changes.push({ field: "files", before, after });
  return changes;
}
