import { describe, expect, it } from "vitest";
import { referenceChanges } from "./referenceDiff";
import type { Source } from "./metadata";

const source: Source = {
  source: "zenodo",
  external_id: "123",
  title: "Dados de clima",
  description: null,
  doi: "10.5281/zenodo.123",
  access: "open",
  version: "1",
  license: "cc-by-4.0",
  landing_urls: [],
  distributions: [
    { name: "data.csv", size_bytes: 10, checksum: "md5:a", access: "open" },
  ],
};

describe("referenceChanges", () => {
  it("identifies a changed licence and file without changing the saved record", () => {
    const current: Source = {
      ...source,
      license: "cc0-1.0",
      distributions: [
        { name: "data.csv", size_bytes: 12, checksum: "md5:b", access: "open" },
      ],
    };
    expect(
      referenceChanges(source, current).map((change) => change.field),
    ).toEqual(["license", "files"]);
    expect(source.license).toBe("cc-by-4.0");
  });

  it("keeps missing values distinct from a declared value", () => {
    expect(
      referenceChanges({ ...source, version: null }, source),
    ).toContainEqual({
      field: "version",
      before: null,
      after: "1",
    });
  });
});
