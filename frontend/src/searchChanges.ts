export interface IndexedReference {
  title: string | null;
  doi: string | null;
  version: string | null;
  references: { source: string; external_id: string }[];
}

export function searchChanges(
  saved: IndexedReference[],
  current: IndexedReference[],
) {
  const index = (items: IndexedReference[]) => {
    const values = new Map<string, IndexedReference>();
    for (const item of items)
      for (const ref of item.references)
        values.set(`${ref.source}:${ref.external_id}`, item);
    return values;
  };
  const before = index(saved);
  const after = index(current);
  const added: IndexedReference[] = [];
  const changed: IndexedReference[] = [];
  const absent: IndexedReference[] = [];
  const seen = new Set<IndexedReference>();
  for (const [key, item] of after) {
    if (!before.has(key) && !seen.has(item)) {
      added.push(item);
      seen.add(item);
    } else if (before.has(key)) {
      const old = before.get(key)!;
      if (
        !seen.has(item) &&
        (old.title !== item.title ||
          old.doi !== item.doi ||
          old.version !== item.version)
      ) {
        changed.push(item);
        seen.add(item);
      }
    }
  }
  seen.clear();
  for (const [key, item] of before)
    if (!after.has(key) && !seen.has(item)) {
      absent.push(item);
      seen.add(item);
    }
  return { added, changed, absent };
}
