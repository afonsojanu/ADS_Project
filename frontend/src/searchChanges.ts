export interface IndexedReference {
  title: string | null;
  doi: string | null;
  version: string | null;
  license?: string | null;
  access?: string | null;
  references: {
    source: string;
    external_id: string;
    license?: string | null;
    access?: string | null;
    formats?: string[];
  }[];
}

export interface FieldChange {
  field: string;
  before: string | null;
  after: string | null;
  source: string | null;
}

export function searchChanges(
  saved: IndexedReference[],
  current: IndexedReference[],
) {
  const keys = (item: IndexedReference) =>
    new Set(item.references.map((ref) => `${ref.source}:${ref.external_id}`));
  const before = saved.map((item) => ({ item, keys: keys(item) }));
  const after = current.map((item) => ({ item, keys: keys(item) }));
  const overlaps = (a: Set<string>, b: Set<string>) =>
    [...a].some((key) => b.has(key));
  const added = after
    .filter(({ keys }) => !before.some((old) => overlaps(keys, old.keys)))
    .map(({ item }) => item);
  const absent = before
    .filter(({ keys }) => !after.some((now) => overlaps(keys, now.keys)))
    .map(({ item }) => item);
  const changed = after
    .filter(({ item, keys }) => {
      const old = before.find((candidate) => overlaps(keys, candidate.keys));
      return !!old && differences(old.item, item).length > 0;
    })
    .map(({ item, keys }) => {
      const old = before.find((candidate) => overlaps(keys, candidate.keys))!;
      const changes = differences(old.item, item);
      return {
        ...item,
        changed_fields: [...new Set(changes.map((change) => change.field))],
        changes,
      };
    });
  return { added, changed, absent };
}

export function confirmedSearchChanges(
  saved: IndexedReference[],
  current: IndexedReference[],
  complete: boolean,
) {
  const compared = searchChanges(saved, current);
  return complete
    ? compared
    : { added: compared.added, changed: [], absent: [] };
}

function differences(
  before: IndexedReference,
  after: IndexedReference,
): FieldChange[] {
  const fields: FieldChange[] = [];
  const add = (
    field: string,
    old: string | null | undefined,
    now: string | null | undefined,
    source: string | null = null,
  ) => fields.push({ field, before: old ?? null, after: now ?? null, source });
  for (const [key, label] of [
    ["title", "Título"],
    ["doi", "DOI"],
    ["version", "Versão"],
    ["license", "Licença"],
    ["access", "Acesso"],
  ] as const) {
    if (before[key] !== undefined && before[key] !== after[key])
      add(label, before[key], after[key]);
  }
  const beforeRefs = new Map(
    before.references.map((ref) => [`${ref.source}:${ref.external_id}`, ref]),
  );
  const afterRefs = new Map(
    after.references.map((ref) => [`${ref.source}:${ref.external_id}`, ref]),
  );
  for (const [key, ref] of beforeRefs) {
    if (!afterRefs.has(key)) add("Fonte removida", key, null, ref.source);
  }
  for (const [key, ref] of afterRefs) {
    if (!beforeRefs.has(key)) add("Fonte adicionada", null, key, ref.source);
  }
  for (const [key, old] of beforeRefs) {
    const now = afterRefs.get(key);
    if (!now) continue;
    if (old.license !== undefined && old.license !== now.license)
      add("Licença", old.license, now.license, old.source);
    if (old.access !== undefined && old.access !== now.access)
      add("Acesso", old.access, now.access, old.source);
    if (
      old.formats !== undefined &&
      JSON.stringify(old.formats) !== JSON.stringify(now.formats)
    )
      add(
        "Formato",
        old.formats.join(", "),
        now.formats?.join(", "),
        old.source,
      );
  }
  return fields;
}
