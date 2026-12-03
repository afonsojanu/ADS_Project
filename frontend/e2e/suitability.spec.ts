import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const source = {
  source: "zenodo",
  external_id: "123",
  title: "Observações costeiras",
  description: "Medições mensais",
  doi: "10.5281/zenodo.123",
  access: "open",
  license: "CC BY 4.0",
  landing_urls: ["https://zenodo.org/records/123"],
  distributions: [{ name: "medicoes.csv", access: "open" }],
};

test("avalia metadados sem prometer adequação à tarefa nem descarregar ficheiros", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "coast",
            title: source.title,
            description: source.description,
            doi: source.doi,
            version: null,
            license: source.license,
            access: source.access,
            conflicts: [],
            possible_matches: [],
            sources: [source],
          },
        ],
        sources: [{ source: "zenodo", total: 1, has_next: false, error: null }],
        complete: true,
        returned_count: 1,
      },
    }),
  );
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({ json: source }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("costa");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  const panel = page.getByRole("region", { name: "Serve para o seu estudo?" });
  await expect(panel).toContainText(
    "Metadados compatíveis com os critérios selecionados",
  );
  await panel.getByLabel("Formato pretendido").selectOption("csv");
  await expect(panel).toContainText("zenodo: medicoes.csv (csv)");
  await panel.getByLabel("Tarefa pretendida").selectOption("classification");
  await expect(panel).toContainText("É necessária confirmação");
  await panel.getByLabel("Formato pretendido").selectOption("parquet");
  await expect(panel).toContainText("Há critérios não cumpridos");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(scan.violations.map((violation) => violation.id)).toEqual([]);
});
