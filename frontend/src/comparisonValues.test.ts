import { expect, test } from "vitest";
import { valuesDiffer } from "./comparisonValues";
const value = (s: { source: string; license: string }) => s.license;
test("deteta licenças trocadas entre fontes", () => {
  expect(
    valuesDiffer(
      [
        [
          { source: "openaire", license: "CC-BY" },
          { source: "zenodo", license: "CC0" },
        ],
        [
          { source: "openaire", license: "CC0" },
          { source: "zenodo", license: "CC-BY" },
        ],
      ],
      value,
    ),
  ).toBe(true);
});
test("valores iguais em fontes diferentes coincidem", () => {
  expect(
    valuesDiffer(
      [
        [{ source: "openaire", license: "desconhecida" }],
        [{ source: "zenodo", license: "desconhecida" }],
      ],
      value,
    ),
  ).toBe(false);
});
test("compara valores na mesma fonte", () => {
  expect(
    valuesDiffer(
      [
        [{ source: "zenodo", license: "CC0" }],
        [{ source: "zenodo", license: "CC-BY" }],
      ],
      value,
    ),
  ).toBe(true);
  expect(
    valuesDiffer(
      [
        [{ source: "zenodo", license: "CC0" }],
        [{ source: "zenodo", license: "CC0" }],
      ],
      value,
    ),
  ).toBe(false);
});
