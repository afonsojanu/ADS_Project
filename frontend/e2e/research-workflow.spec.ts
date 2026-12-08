import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

const largeFile = {
  name: "observacoes.csv",
  format: "CSV",
  size_bytes: 30 * 1024 * 1024,
  checksum: "md5:abc",
  download_url:
    "https://zenodo.org/api/records/123/files/observacoes.csv/content",
  access: "open",
};
const saved = {
  source: "zenodo",
  external_id: "123",
  title: "Observações costeiras",
  description: null,
  doi: "10.5281/zenodo.123",
  version: "1",
  license: "cc-by-4.0",
  access: "open",
  authors: ["Maria Silva"],
  landing_urls: ["https://zenodo.org/records/123"],
  distributions: [largeFile],
};
const datasets = [
  {
    id: "dataset-one",
    title: "Observações costeiras",
    description: null,
    doi: saved.doi,
    version: "1",
    license: saved.license,
    access: "open",
    conflicts: [],
    possible_matches: [],
    sources: [saved],
  },
  {
    id: "dataset-two",
    title: "Temperatura do oceano",
    description: null,
    doi: null,
    version: null,
    license: null,
    access: null,
    conflicts: [],
    possible_matches: [],
    sources: [
      {
        source: "openaire",
        external_id: "other",
        title: "Temperatura do oceano",
        description: null,
        doi: null,
        access: null,
        license: null,
        landing_urls: [],
      },
    ],
  },
];

test("triagem entre páginas, alterações na fonte e dossiê preservam o alcance", async ({
  page,
}) => {
  const collection = {
    id: "study-one",
    name: "Estudo costeiro",
    description: "Comparar séries costeiras",
    item_count: 2,
  };
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [collection] }),
  );
  await page.route("**/api/collections/study-one", (route) =>
    route.fulfill({
      json: {
        ...collection,
        items: datasets,
        item_annotations: {
          "dataset-one": {
            note: null,
            tags: [],
            decision: "candidate",
            decision_reason: "Série relevante",
          },
          "dataset-two": {
            note: null,
            tags: [],
            decision: "review",
            decision_reason: null,
          },
        },
        metadata_scope: "Metadados guardados",
      },
    }),
  );
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({
      json: {
        ...saved,
        license: "cc0-1.0",
        distributions: [{ ...largeFile, size_bytes: 35 * 1024 * 1024 }],
      },
    }),
  );
  await page.route("**/api/collections/study-one/dossier", (route) =>
    route.fulfill({
      json: {
        generated_at: "2026-12-07T10:00:00Z",
        scope: "Índice da página",
        collection: {
          ...collection,
          objective: collection.description,
          created_at: "2026-12-07T09:00:00Z",
          updated_at: "2026-12-07T10:00:00Z",
        },
        searches: [1, 2].map((number) => ({
          id: `search-${number}`,
          created_at: "2026-12-07T09:00:00Z",
          snapshot: {
            criteria: {
              q: "clima",
              source: "all",
              subject: "oceanos",
              page: number,
            },
            complete: true,
            returned_count: 1,
            sources: [],
          },
        })),
        references: datasets.map((item, index) => ({
          id: item.id,
          title: item.title,
          doi: item.doi,
          version: item.version,
          sources: item.sources.map((source) => ({
            ...source,
            license: source.license ?? null,
            landing_urls: source.landing_urls,
          })),
          decision: {
            note: null,
            tags: [],
            decision: index === 0 ? "candidate" : "review",
            decision_reason: index === 0 ? "Série relevante" : null,
          },
        })),
        preparations: [],
      },
    }),
  );
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.getByRole("button", { name: "Triagem entre pesquisas" }).click();
  await expect(page.locator(".research-shortlist-list")).toContainText(
    "Observações costeiras",
  );
  await expect(page.locator(".research-shortlist-list")).toContainText(
    "Temperatura do oceano",
  );
  await page.getByRole("button", { name: "Explorar", exact: true }).click();
  await page.getByRole("button", { name: /Biblioteca/ }).click();
  await page.getByRole("button", { name: "Verificar alterações" }).click();
  await expect(page.locator(".reference-refresh-source")).toContainText(
    "cc-by-4.0",
  );
  await expect(page.locator(".reference-refresh-source")).toContainText(
    "cc0-1.0",
  );
  await page.getByRole("button", { name: "Documentar", exact: true }).click();
  await page.getByRole("button", { name: "Dossiê", exact: true }).click();
  await expect(page.locator(".research-dossier-timeline")).toContainText(
    "Página 2",
  );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar dossiê" }).click();
  const report = await downloadPromise;
  const text = await readFile(await report.path(), "utf8");
  expect(text).toContain("Série relevante");
  expect(text).toContain("Página 2");
  expect(text).toContain("Assunto: oceanos");
  expect(text).toContain("cc-by-4.0");
  expect(text).not.toContain("observacoes.csv");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(scan.violations.map((violation) => violation.id)).toEqual([]);
});

test("um CSV grande oferece plano sem importar conteúdo", async ({ page }) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({
      json: [
        {
          id: "study-one",
          name: "Estudo costeiro",
          description: "",
          item_count: 1,
        },
      ],
    }),
  );
  await page.route("**/api/collections/study-one", (route) =>
    route.fulfill({
      json: {
        id: "study-one",
        name: "Estudo costeiro",
        description: "",
        item_count: 1,
        items: [datasets[0]],
        item_annotations: {},
        metadata_scope: "Metadados guardados",
      },
    }),
  );
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Ver ficha completa" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descarregar plano sem importar o ficheiro" })
    .click();
  const file = await downloadPromise;
  const plan = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(plan.file.declared_size_bytes).toBe(30 * 1024 * 1024);
  expect(plan.research_context.collection_id).toBe("study-one");
  expect(JSON.stringify(plan)).not.toContain("/content");
});
