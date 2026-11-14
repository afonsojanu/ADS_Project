import { expect, test } from "@playwright/test";

test("resultados em lista e tabela preservam o índice e o retorno à ficha", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "view-test",
            title: "Observations for research",
            description: "Monthly observations",
            doi: "10.1234/example",
            version: null,
            license: null,
            access: "open",
            conflicts: [],
            possible_matches: [],
            sources: [
              {
                source: "zenodo",
                external_id: "123",
                title: "Observations for research",
                description: null,
                doi: "10.1234/example",
                access: "open",
                landing_urls: [],
              },
            ],
          },
        ],
        complete: true,
        returned_count: 1,
        sources: [
          {
            source: "zenodo",
            total: 1,
            total_relation: "eq",
            cached: false,
            error: null,
            has_next: false,
          },
        ],
      },
    }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("observations");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.locator(".dataset-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.locator(".dataset-card")).toHaveCount(0);
  const tableRegion = page.getByRole("region", {
    name: "Resultados em tabela",
  });
  await tableRegion.focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#view-view-test")).toBeFocused();
  expect(
    await page.locator("#view-view-test").evaluate((element) => {
      const region = element
        .closest(".catalogue-table-scroll")!
        .getBoundingClientRect();
      const button = element.getBoundingClientRect();
      return button.left >= region.left + 8 && button.right <= region.right - 8;
    }),
  ).toBe(true);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  await expect(page.locator(".dataset-detail")).toBeVisible();
  await page.getByRole("button", { name: /Voltar aos resultados/ }).click();
  await expect(page.locator("#view-view-test")).toBeFocused();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.locator(".dataset-card")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await expect(page.getByLabel("O que procura?")).toHaveValue("");
});
