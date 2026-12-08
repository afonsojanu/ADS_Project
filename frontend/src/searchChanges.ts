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
      return { ...item, changed_fields: differences(old.item, item) };
    });
  return { added, changed, absent };
}

function differences(
  before: IndexedReference,
  after: IndexedReference,
): string[] {
  const fields: string[] = [];
  for (const [key, label] of [
    ["title", "Título"],
    ["doi", "DOI"],
    ["version", "Versão"],
    ["license", "Licença"],
    ["access", "Acesso"],
  ] as const) {
    if (before[key] !== undefined && before[key] !== after[key])
      fields.push(label);
  }
  const beforeRefs = new Map(
    before.references.map((ref) => [`${ref.source}:${ref.external_id}`, ref]),
  );
  const afterRefs = new Map(
    after.references.map((ref) => [`${ref.source}:${ref.external_id}`, ref]),
  );
  if (
    beforeRefs.size !== afterRefs.size ||
    [...beforeRefs.keys()].some((key) => !afterRefs.has(key))
  )
    fields.push("Fontes");
  for (const [key, old] of beforeRefs) {
    const now = afterRefs.get(key);
    if (!now) continue;
    if (
      old.license !== undefined &&
      old.license !== now.license &&
      !fields.includes("Licença")
    )
      fields.push("Licença");
    if (
      old.access !== undefined &&
      old.access !== now.access &&
      !fields.includes("Acesso")
    )
      fields.push("Acesso");
    if (
      old.formats !== undefined &&
      JSON.stringify(old.formats) !== JSON.stringify(now.formats) &&
      !fields.includes("Formato")
    )
      fields.push("Formato");
  }
  return fields;
}
