import { expect, test } from "vitest";
import { searchChanges, type IndexedReference } from "./searchChanges";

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
