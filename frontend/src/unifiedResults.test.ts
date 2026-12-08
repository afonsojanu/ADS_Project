import { describe, expect, it } from "vitest";
import type { Dataset, Source } from "./metadata";
import { unifyLoadedPages } from "./unifiedResults";

const source = (
  name: string,
  id: string,
  title: string,
  license = "CC0",
): Source => ({
  source: name,
  external_id: id,
  title,
  description: "Descrição",
  doi: "10.1234/example",
  access: "open",
  license,
  landing_urls: [],
});

const item = (id: string, origin: Source): Dataset => ({
  id,
  title: origin.title,
  description: origin.description,
  doi: origin.doi,
  version: null,
  license: origin.license ?? null,
  access: origin.access,
  conflicts: [],
  possible_matches: [],
  sources: [origin],
});

describe("índice unificado", () => {
  it("reúne o mesmo DOI entre páginas e conserva as fontes e conflitos", () => {
    const first = item("same-doi", source("openaire", "a", "Dados", "CC0"));
    const second = item("same-doi", source("zenodo", "b", "Dados", "CC-BY"));
    const result = unifyLoadedPages([
      { page: 2, items: [second] },
      { page: 1, items: [first] },
      { page: 3, items: [second] },
    ]);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].sources.map((entry) => entry.source)).toEqual([
      "openaire",
      "zenodo",
    ]);
    expect(result.items[0].conflicts).toContain("license");
    expect(result.sourceRecords).toBe(2);
    expect(result.mergedRecords).toBe(1);
  });

  it("mantém títulos iguais sem DOI confirmado em entradas distintas", () => {
    const first = item("one", source("openaire", "a", "Dados"));
    const second = item("two", source("zenodo", "b", "Dados"));
    const result = unifyLoadedPages([
      { page: 1, items: [first] },
      { page: 2, items: [second] },
    ]);
    expect(result.items).toHaveLength(2);
    expect(result.possibleMatches).toBe(2);
    expect(result.items[0].possible_matches).toEqual(["two"]);
  });

  it("conserva a descrição agregada quando a origem não a declara", () => {
    const sparse = source("zenodo", "a", "Dados");
    sparse.description = null;
    const first = {
      ...item("same-doi", sparse),
      description: "Resumo agregado",
    };
    const result = unifyLoadedPages([{ page: 1, items: [first] }]);
    expect(result.items[0].description).toBe("Resumo agregado");
  });

  it("assinala possíveis correspondências em qualquer título de origem", () => {
    const first = item("first", source("openaire", "a", "Título A"));
    first.sources.push(source("zenodo", "b", "Título B"));
    const second = item("second", source("zenodo", "c", "Título B"));
    const result = unifyLoadedPages([{ page: 1, items: [first, second] }]);
    expect(result.items[0].possible_matches).toEqual(["second"]);
    expect(result.items[1].possible_matches).toEqual(["first"]);
  });
});
