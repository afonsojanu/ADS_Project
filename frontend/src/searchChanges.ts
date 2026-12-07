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
      return (
        !!old &&
        (old.item.title !== item.title ||
          old.item.doi !== item.doi ||
          old.item.version !== item.version ||
          keys.size !== old.keys.size ||
          [...keys].some((key) => !old.keys.has(key)))
      );
    })
    .map(({ item }) => item);
  return { added, changed, absent };
}
