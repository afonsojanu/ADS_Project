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
  expect(output).toContain("@misc{zenodo_42_1_1,");
  expect(output).toContain("title = {A \\{study\\}},\n");
  expect(output).toContain("author = {Maria Silva}");
  expect(output).not.toContain("javascript:");
  expect(output).not.toContain("file =");
});

it("mantém cada citação ligada aos metadados da respetiva fonte", () => {
  const item: Dataset = {
    id: "shared",
    title: "Título agregado",
    description: null,
    doi: "10.1234/aggregated",
    version: null,
    license: null,
    access: null,
    conflicts: ["title"],
    possible_matches: [],
    sources: [
      {
        source: "openaire",
        external_id: "a",
        title: "Título A",
        description: null,
        doi: "10.1234/a",
        access: null,
        landing_urls: [],
        authors: ["Autora A"],
      },
      {
        source: "zenodo",
        external_id: "b",
        title: "Título B",
        description: null,
        doi: "10.1234/b",
        access: null,
        landing_urls: [],
        authors: ["Autor B"],
      },
    ],
  };
  const output = collectionBibtex([item]);
  const entries = output.split("\n\n");
  expect(entries).toHaveLength(2);
  expect(entries[0]).toContain("author = {Autora A}");
  expect(entries[0]).toContain("doi = {10.1234/a}");
  expect(entries[0]).not.toContain("Autor B");
  expect(entries[1]).toContain("author = {Autor B}");
  expect(entries[1]).toContain("doi = {10.1234/b}");
  expect(entries[1]).not.toContain("Autora A");
  expect(output).not.toContain("10.1234/aggregated");
});
