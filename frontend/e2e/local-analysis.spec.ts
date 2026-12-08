import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a comparação assistida mostra evidência e limites sem descarregar ficheiros", async ({
  page,
}) => {
  const collectionId = "11111111-1111-4111-8111-111111111111";
  const ids = [
    "22222222-2222-4222-8222-222222222222",
    "33333333-3333-4333-8333-333333333333",
  ];
  const collection = {
    id: collectionId,
    name: "Estudo de precipitação",
    item_count: 2,
    description: "Previsão de chuva",
  };
  const datasets = ids.map((id, index) => ({
    id,
    title: index === 0 ? "Série de chuva A" : "Série de chuva B",
    description: "Medições mensais",
    doi: `10.1234/chuva-${index}`,
    version: "1",
    license: "CC BY 4.0",
    access: "open",
    conflicts: [],
    possible_matches: [],
    sources: [
      {
        source: "zenodo",
        external_id: String(100 + index),
        title: index === 0 ? "Série de chuva A" : "Série de chuva B",
        description: "Medições mensais",
        doi: `10.1234/chuva-${index}`,
        license: "CC BY 4.0",
        access: "open",
        landing_urls: [`https://zenodo.org/records/${100 + index}`],
        distributions: [],
      },
    ],
  }));
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [collection] }),
  );
  await page.route(`**/api/collections/${collectionId}`, (route) =>
    route.fulfill({
      json: {
        ...collection,
        items: datasets,
        item_annotations: {},
        metadata_scope: "Metadados guardados",
      },
    }),
  );
  let available = false;
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      json: {
        status: available ? "ready" : "model_missing",
        model: "qwen3:4b-instruct",
      },
    }),
  );
  let submitted: Record<string, unknown> | null = null;
  await page.route(`**/api/collections/${collectionId}/analysis`, (route) => {
    submitted = route.request().postDataJSON();
    return route.fulfill({
      json: {
        goal: "Comparar séries de chuva para previsão",
        focus_fields: ["formats", "description"],
        assessments: ids.map((datasetId, index) => ({
          dataset_id: datasetId,
          title: datasets[index].title,
          evidence: [
            { field: "formats", value: "—" },
            { field: "description", value: "Medições mensais" },
          ],
          question: "Que cobertura temporal tem o ficheiro na fonte?",
        })),
        model: "qwen3:4b-instruct",
        generated_at: "2026-12-03T10:00:00Z",
        basis: "saved_metadata",
      },
    });
  });

  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  for (const dataset of datasets)
    await page.getByRole("checkbox", { name: dataset.title }).check();
  await page.getByRole("button", { name: "Comparar datasets (2)" }).click();
  await expect(page.getByText("Modelo local indisponível")).toBeVisible();
  available = true;
  await page.getByRole("button", { name: "Verificar modelo" }).click();
  await expect(page.getByText("Modelo local disponível")).toBeVisible();
  await page
    .getByLabel("Qual é o objetivo do estudo?")
    .fill("Comparar séries de chuva para previsão");
  await page.getByRole("button", { name: "Analisar seleção" }).click();
  await expect(
    page.getByText(
      "Para este objetivo, compare os campos sugeridos e confirme na origem aquilo que os metadados não mostram.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Que cobertura temporal tem o ficheiro na fonte?"),
  ).toHaveCount(2);
  await expect(
    page
      .locator(".local-analysis-evidence dd")
      .filter({ hasText: "Não indicado" }),
  ).toHaveCount(2);
  expect(submitted).toMatchObject({ dataset_ids: ids, language: "pt" });
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(scan.violations).toEqual([]);
});
