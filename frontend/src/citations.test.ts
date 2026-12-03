import { expect, it } from "vitest";
import type { Dataset } from "./metadata";
import { collectionBibtex } from "./citations";

it("exporta apenas metadados de citação e rejeita links inseguros", () => {
  const item: Dataset = {
    id: "one",
    title: "A {study}",
    description: null,
    doi: "10.1234/one",
    version: "v2",
    license: null,
    access: null,
    conflicts: [],
    possible_matches: [],
    sources: [
      {
        source: "zenodo",
        external_id: "42",
        title: "A {study}",
        description: null,
        doi: "10.1234/one",
        access: null,
        landing_urls: ["javascript:alert(1)"],
        authors: ["Maria Silva"],
      },
    ],
  };
  const output = collectionBibtex([item]);
  expect(output).toContain("@misc{zenodo_42_1,");
  expect(output).toContain("title = {A \\{study\\}},\n");
  expect(output).toContain("author = {Maria Silva}");
  expect(output).not.toContain("javascript:");
  expect(output).not.toContain("file =");
});
