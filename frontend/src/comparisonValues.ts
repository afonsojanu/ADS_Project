export function valuesDiffer<T extends { source: string }>(
  groups: T[][],
  value: (source: T) => string,
): boolean {
  const signature = (sources: T[]) =>
    JSON.stringify([...new Set(sources.map(value))].sort());
  if (new Set(groups.map(signature)).size > 1) return true;
  const shared = [
    ...new Set(groups[0]?.map((source) => source.source) ?? []),
  ].filter((name) =>
    groups.every((sources) => sources.some((source) => source.source === name)),
  );
  return shared.some(
    (name) =>
      new Set(
        groups.map((sources) =>
          signature(sources.filter((source) => source.source === name)),
        ),
      ).size > 1,
  );
}
