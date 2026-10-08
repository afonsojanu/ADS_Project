import { expect, test } from "vitest";
import { doiLink, safeLink } from "./metadata";

test("ligações de metadados aceitam apenas protocolos de navegação", () => {
  expect(safeLink("javascript:alert(1)")).toBeUndefined();
  expect(safeLink("data:text/html,hello")).toBeUndefined();
  expect(safeLink("not a URL")).toBeUndefined();
  expect(safeLink("https://zenodo.org/records/123")).toBe(
    "https://zenodo.org/records/123",
  );
});
test("DOI em URL oficial é convertido sem duplicar o prefixo", () => {
  expect(doiLink("https://doi.org/10.1234/Example")).toBe(
    "https://doi.org/10.1234/Example",
  );
  expect(doiLink("10.1234/example")).toBe("https://doi.org/10.1234/example");
  expect(doiLink("https://unknown.example/test")).toBeUndefined();
  expect(doiLink("10.1234/example?x#part")).toBe(
    "https://doi.org/10.1234/example%3Fx%23part",
  );
  expect(doiLink("https://doi.org/10.1234/example%3Fx")).toBe(
    "https://doi.org/10.1234/example%3Fx",
  );
});
