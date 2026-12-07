import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

test("o dossiê guarda decisões e notas e exporta o índice sem ficheiros", async ({
  page,
}) => {
  let annotation = {
    note: null as string | null,
    tags: [] as string[],
    decision: "review",
    decision_reason: null as string | null,
  };
  const collection = {
    id: "study-one",
    name: "Estudo costeiro",
    description: "Dados para comparar erosão.",
    item_count: 1,
  };
  const dataset = {
    id: "dataset-one",
    title: "Observações costeiras",
    description: null,
    doi: "10.1234/coast",
    version: "v1",
    license: "CC BY 4.0",
    access: "open",
    conflicts: [],
    possible_matches: [],
    sources: [
      {
        source: "zenodo",
        external_id: "123",
        title: "Observações costeiras",
        description: null,
        doi: "10.1234/coast",
        access: "open",
        license: "CC BY 4.0",
        authors: ["Maria Silva"],
        landing_urls: ["https://zenodo.org/records/123"],
      },
    ],
  };
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [collection] }),
  );
  await page.route("**/api/collections/study-one", (route) =>
    route.fulfill({
      json: {
        ...collection,
        items: [dataset],
        item_annotations: { "dataset-one": annotation },
        metadata_scope: "Metadados guardados",
      },
    }),
  );
  await page.route(
    "**/api/collections/study-one/items/dataset-one",
    async (route) => {
      annotation = route.request().postDataJSON();
      await route.fulfill({ json: annotation });
    },
  );
  await page.goto("/colecoes");
  await expect(page.locator(".collection-study-description")).toContainText(
    "Dados para comparar erosão.",
  );
  const library = page.locator(".reference-library:visible");
  await expect(library.getByLabel("Decisão e contexto")).toHaveCount(1);
  await library
    .getByLabel("Decisão e contexto")
    .fill("Confirmar licença com a equipa.");
  await library.getByLabel("Etiquetas").fill("Costa, Por rever");
  await library.getByLabel("Decisão de seleção").selectOption("candidate");
  await library
    .getByLabel("Fundamento da decisão")
    .fill("Série temporal relevante.");
  await library.getByRole("button", { name: "Guardar notas" }).click();
  await expect(page.locator(".action-feedback")).toContainText(
    "Notas da referência guardadas.",
  );
  expect(annotation).toEqual({
    note: "Confirmar licença com a equipa.",
    tags: ["Costa", "Por rever"],
    decision: "candidate",
    decision_reason: "Série temporal relevante.",
  });
  await page.reload();
  await expect(library.getByLabel("Decisão e contexto")).toHaveValue(
    annotation.note ?? "",
  );
  await expect(library.getByLabel("Decisão de seleção")).toHaveValue(
    "candidate",
  );
  const reportPromise = page.waitForEvent("download");
  await library.getByRole("button", { name: "Exportar decisões" }).click();
  const report = await reportPromise;
  expect(report.suggestedFilename()).toBe("ads-decisoes.txt");
  const decisionText = await readFile(await report.path(), "utf8");
  expect(decisionText).toContain("Estudo costeiro");
  expect(decisionText).toContain("Dados para comparar erosão.");
  expect(decisionText).toContain("Série temporal relevante.");
  expect(decisionText).toContain("Observações costeiras");
  const downloadPromise = page.waitForEvent("download");
  await library
    .getByRole("button", { name: "Exportar citações BibTeX" })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("ads-referencias.bib");
  const bibliography = await readFile(await download.path(), "utf8");
  expect(bibliography).toContain("@misc{zenodo_123_1_1,");
  expect(bibliography).toContain("doi = {10.1234/coast}");
  expect(bibliography).not.toContain("Medições mensais");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    scan.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        reason: node.failureSummary,
      })),
    })),
  ).toEqual([]);
});
