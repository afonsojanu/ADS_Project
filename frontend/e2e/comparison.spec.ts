import { expect, test } from "@playwright/test";
const items = [
  {
    id: "one",
    title: "Reservoir observations",
    sources: [
      {
        source: "zenodo",
        external_id: "10",
        title: "Reservoir observations",
        version: "v2",
        subjects: ["climate"],
        license: "cc-by-4.0",
        access: "open",
        doi: "10.1234/one",
        description: "<p>Observed values</p>",
        landing_urls: [],
        distributions: [{ name: "values.csv", size_bytes: 0 }],
      },
    ],
  },
  {
    id: "two",
    title: "Model estimates",
    sources: [
      {
        source: "openaire",
        external_id: "graph-two",
        title: "Model estimates",
        subjects: [],
        license: null,
        access: null,
        description: null,
        landing_urls: [],
        distributions: [],
      },
    ],
  },
];
test("compares distinct sources, preserves missing values and opens the same saved metadata", async ({
  page,
}) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 2 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 2,
        metadata_scope: "Metadados guardados",
        items,
      },
    }),
  );
  let remoteRequests = 0;
  await page.route("**/api/sources/**", (route) => {
    remoteRequests++;
    return route.abort();
  });
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const comparison = page.locator(".comparison");
  await comparison
    .getByRole("checkbox", { name: "Reservoir observations" })
    .check();
  await expect(
    comparison.getByRole("button", {
      name: "Comparar datasets (1)",
      exact: true,
    }),
  ).toBeDisabled();
  await comparison.getByRole("checkbox", { name: "Model estimates" }).check();
  await comparison
    .getByRole("button", { name: "Comparar datasets (2)", exact: true })
    .click();
  const table = comparison.getByRole("table");
  await expect(table.getByRole("row", { name: /Proveniência/ })).toContainText(
    "Zenodo · 10",
  );
  await expect(table.getByRole("row", { name: /Proveniência/ })).toContainText(
    "OpenAIRE · graph-two",
  );
  await expect(table.getByRole("row", { name: /^Licença/ })).toContainText(
    "cc-by-4.0",
  );
  await expect(table.getByRole("row", { name: /^Licença/ })).toContainText(
    "Não disponibilizado",
  );
  await expect(
    table.getByRole("row", { name: /^Formato declarado/ }),
  ).toContainText("Não disponibilizado");
  await expect(
    table.getByRole("row", { name: /^Tamanho dos ficheiros/ }),
  ).toContainText("0 bytes");
  await comparison
    .getByRole("checkbox", { name: "Mostrar apenas diferenças" })
    .check();
  await expect(
    table.getByRole("row", { name: /^Formato declarado/ }),
  ).toHaveCount(0);
  await expect(table.getByRole("row", { name: /^Licença/ })).toContainText(
    "cc-by-4.0",
  );
  await expect(table.getByRole("row", { name: /Proveniência/ })).toBeVisible();
  await comparison
    .getByRole("checkbox", { name: "Mostrar apenas diferenças" })
    .uncheck();
  await expect(
    table.getByRole("row", { name: /^Formato declarado/ }),
  ).toBeVisible();
  await comparison
    .getByRole("button", {
      name: /Abrir ficha guardada\s*:\s*Reservoir observations/,
    })
    .click();
  await expect(comparison.locator(".dataset-detail")).toContainText(
    "cc-by-4.0",
  );
  await expect(comparison.locator(".dataset-detail")).toContainText(
    "não foram atualizados nas fontes",
  );
  expect(remoteRequests).toBe(0);
  await comparison
    .getByRole("button", { name: "Voltar aos resultados" })
    .click();
  await comparison
    .getByRole("button", {
      name: /Retirar da comparação\s*:\s*Model estimates/,
    })
    .click();
  await expect(comparison.getByRole("status")).toContainText(
    "pelo menos dois datasets",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("o filtro de candidatos retira referências excluídas da comparação", async ({
  page,
}) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 2 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 2,
        metadata_scope: "Metadados guardados",
        items,
        item_annotations: {
          one: {
            note: null,
            tags: [],
            decision: "candidate",
            decision_reason: "Relevante",
          },
          two: {
            note: null,
            tags: [],
            decision: "excluded",
            decision_reason: "Sem acesso",
          },
        },
      },
    }),
  );
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const comparison = page.locator(".comparison");
  await comparison
    .getByRole("checkbox", { name: "Reservoir observations" })
    .check();
  await comparison.getByRole("checkbox", { name: "Model estimates" }).check();
  await comparison
    .getByRole("checkbox", { name: "Mostrar apenas candidatos" })
    .check();
  await expect(
    comparison.getByRole("checkbox", { name: "Model estimates" }),
  ).toHaveCount(0);
  await expect(
    comparison.getByRole("button", { name: "Comparar datasets (1)" }),
  ).toBeDisabled();
});
