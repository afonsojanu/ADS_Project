import { expect, test } from "@playwright/test";

const source = {
  source: "zenodo",
  external_id: "123",
  title: "Medições de exemplo",
  access: "open",
  license: "cc-by-4.0",
  landing_urls: ["https://zenodo.org/records/123"],
  distributions: [
    {
      name: "medicoes.csv",
      access: "open",
      size_bytes: 100,
      download_url:
        "https://zenodo.org/api/records/123/files/medicoes.csv/content",
    },
  ],
};
const queued = {
  id: "job-1",
  status: "queued",
  expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  provenance: { origin: "zenodo", filename: "medicoes.csv" },
  parameters: { separator: "," },
};

test("importação Zenodo mostra a fila e atualiza o perfil sem bloquear a página", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "dataset-1",
            title: source.title,
            description: null,
            doi: null,
            version: null,
            authors: [],
            subjects: [],
            license: source.license,
            access: "open",
            conflicts: [],
            possible_matches: [],
            sources: [source],
          },
        ],
        complete: true,
        returned_count: 1,
        sources: [{ source: "zenodo", total: 1, error: null, has_next: false }],
      },
    }),
  );
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({ json: source }),
  );
  await page.route("**/api/preparations/zenodo/jobs", (route) =>
    route.fulfill({ status: 202, json: queued }),
  );
  let polls = 0;
  await page.route("**/api/preparations/job-1", (route) => {
    polls++;
    return route.fulfill({
      json:
        polls === 1
          ? { ...queued, status: "running" }
          : {
              ...queued,
              status: "profiled",
              provenance: {
                ...queued.provenance,
                sha256: "abc",
                size_bytes: 100,
                profile: {
                  row_count: 1,
                  column_count: 1,
                  duplicate_rows: 0,
                  columns: [
                    {
                      name: "valor",
                      inferred_type: "integer",
                      missing: 0,
                      distinct: 1,
                      minimum: 1,
                      maximum: 1,
                    },
                  ],
                  sample: [["1"]],
                  sample_limit: 5,
                  sample_cell_limit: 100,
                  sample_truncated: false,
                  missing_policy: "not_assessed",
                  type_scope: "sample",
                },
              },
            },
    });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("medicoes");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  await page.getByRole("button", { name: /Continuar para preparação/ }).click();
  await page.getByRole("checkbox", { name: /Li as condições/ }).check();
  await page
    .getByRole("button", { name: "Iniciar importação do Zenodo" })
    .click();
  await expect(
    page.getByText("Importação em espera.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Perfil de medicoes.csv" }),
  ).toBeVisible({
    timeout: 10000,
  });
  expect(polls).toBeGreaterThanOrEqual(2);
});
