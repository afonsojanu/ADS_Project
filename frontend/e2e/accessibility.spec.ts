import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabTo(page: Page, target: Locator) {
  for (let attempt = 0; attempt < 240; attempt++) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Não foi possível alcançar o controlo por teclado");
}

async function accessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        reason: n.failureSummary,
      })),
    })),
  ).toEqual([]);
}

test("keyboard navigation and automated accessibility cover home and preparation forms", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await accessible(page);
  const homeMenu = page.getByRole("button", { name: "Abrir navegação" });
  if (await homeMenu.isVisible()) await homeMenu.click();
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Pesquisar", exact: true })
    .click();
  await tabTo(page, page.getByLabel("O que procura?"));
  await page.keyboard.type("climate");
  await expect(page.getByLabel("O que procura?")).toHaveValue("climate");
  const toggle = page.getByRole("button", { name: "Abrir navegação" });
  if (await toggle.isVisible()) await toggle.click();
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Preparação", exact: true })
    .click();
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "teclado.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "x,y\n" +
        Array.from({ length: 30 }, (_, i) => `${i},${i * 2}`).join("\n"),
    ),
  });
  const rights = section.getByRole("checkbox", { name: /Li as condições/ });
  await tabTo(page, rights);
  await page.keyboard.press("Space");
  await expect(rights).toBeChecked();
  const importButton = section.getByRole("button", {
    name: "Importar e apresentar perfil",
  });
  await tabTo(page, importButton);
  await page.keyboard.press("Enter");
  await expect(
    section.getByRole("heading", {
      name: "Perfil de teclado.csv",
      exact: true,
    }),
  ).toBeVisible();
  await accessible(page);
  await tabTo(page, page.getByLabel("Título do dataset preparado"));
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Dados para demonstração");
  await expect(page.getByLabel("Título do dataset preparado")).toHaveValue(
    "Dados para demonstração",
  );
  const ids = await page
    .locator("[id]")
    .evaluateAll((elements) => elements.map((e) => e.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
