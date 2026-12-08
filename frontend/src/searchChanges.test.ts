import { expect, test } from "vitest";
import {
  confirmedSearchChanges,
  searchChanges,
  type IndexedReference,
} from "./searchChanges";

const ref = (id: string, title: string): IndexedReference => ({
  title,
  doi: null,
  version: null,
  references: [{ source: "zenodo", external_id: id }],
});

test("compares stable source identifiers without calling missing page entries deleted", () => {
  const result = searchChanges(
    [ref("1", "Antigo"), ref("2", "Fora da página")],
    [ref("1", "Novo título"), ref("3", "Novo")],
  );
  expect(result.changed.map((item) => item.title)).toEqual(["Novo título"]);
  expect(result.added.map((item) => item.title)).toEqual(["Novo"]);
  expect(result.absent.map((item) => item.title)).toEqual(["Fora da página"]);
});

test("counts an aggregated dataset once when one source changes", () => {
  const saved = {
    ...ref("1", "Mesmo dataset"),
    references: [
      { source: "zenodo", external_id: "1" },
      { source: "openaire", external_id: "a" },
    ],
  };
  const current = {
    ...ref("1", "Mesmo dataset"),
    references: [{ source: "zenodo", external_id: "1" }],
  };
  const result = searchChanges([saved], [current]);
  expect(result.added).toHaveLength(0);
  expect(result.absent).toHaveLength(0);
  expect(result.changed).toHaveLength(1);
});

test("detects changes in licence, access and file format", () => {
  const saved = {
    ...ref("1", "Climate"),
    license: "cc-by-4.0",
    access: "open",
    references: [
      {
        source: "zenodo",
        external_id: "1",
        license: "cc-by-4.0",
        access: "open",
        formats: ["csv"],
      },
    ],
  };
  const current = {
    ...saved,
    license: "restricted",
    access: "restricted",
    references: [
      {
        source: "zenodo",
        external_id: "1",
        license: "restricted",
        access: "restricted",
        formats: ["json"],
      },
    ],
  };
  const result = searchChanges([saved], [current]);
  expect(result.changed).toHaveLength(1);
  expect(result.changed[0].changed_fields).toEqual([
    "Licença",
    "Acesso",
    "Formato",
  ]);
  expect(result.changed[0].changes).toContainEqual({
    field: "Licença",
    before: "cc-by-4.0",
    after: "restricted",
    source: "zenodo",
  });
});

test("legacy indexes do not report new fields as changes", () => {
  const current = {
    ...ref("1", "Climate"),
    license: "cc-by-4.0",
    access: "open",
    references: [
      {
        source: "zenodo",
        external_id: "1",
        license: "cc-by-4.0",
        access: "open",
        formats: ["csv"],
      },
    ],
  };
  expect(searchChanges([ref("1", "Climate")], [current]).changed).toHaveLength(
    0,
  );
});

test("partial source responses do not assert removed sources or changed metadata", () => {
  const saved = {
    ...ref("1", "Climate"),
    references: [
      { source: "zenodo", external_id: "1" },
      { source: "openaire", external_id: "a" },
    ],
  };
  const current = ref("1", "Climate");
  const result = confirmedSearchChanges([saved], [current], false);
  expect(result.changed).toEqual([]);
  expect(result.absent).toEqual([]);
});
