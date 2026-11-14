import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
async function navigate(page: Page, name: string) {
  const clickVisible = async (target: ReturnType<Page["getByRole"]>) => {
    await expect(target).toBeVisible();
    const box = (await target.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const toggle = page.getByRole("button", { name: "Abrir navegação" });
  if (await toggle.isVisible()) await clickVisible(toggle);
  await clickVisible(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name, exact: true }),
  );
}
const source = {
  source: "zenodo",
  external_id: "123",
  title: "Observações para navegação",
  access: "open",
  license: "cc-by-4.0",
  landing_urls: [],
  distributions: [{ name: "observacoes.csv", access: "open", size_bytes: 100 }],
};
test("preserva pesquisa e rascunhos entre páginas e no histórico; CSV abre preparação", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/datasets?**", (route) => {
    calls++;
    return route.fulfill({
      json: {
        items: [
          {
            id: "nav-dataset",
            title: source.title,
            description: null,
            doi: null,
            version: null,
            license: "cc-by-4.0",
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
    });
  });
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({ json: source }),
  );
  await page.goto("/");
  await page
    .getByRole("link", { name: "Descobrir datasets", exact: true })
    .click();
  await expect(page).toHaveURL(/\/pesquisa$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: source.title, exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  const position = await page.evaluate(() => scrollY);
  await navigate(page, "Coleções");
  await page
    .getByLabel("Nome da nova coleção", { exact: true })
    .fill("Rascunho preservado");
  await page.goBack();
  await expect(page.getByLabel("O que procura?")).toHaveValue("climate");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(position);
  expect(calls).toBe(1);
  await page.goForward();
  await expect(
    page.getByLabel("Nome da nova coleção", { exact: true }),
  ).toHaveValue("Rascunho preservado");
  await page.getByRole("link", { name: "Continuar a pesquisa" }).click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  await page.getByRole("button", { name: /Inspecionar este CSV/ }).click();
  await expect(page).toHaveURL(/\/preparacao$/);
  await expect(
    page.getByRole("heading", { name: "Ficheiro escolhido no Zenodo" }),
  ).toBeVisible();
  await expect(page.locator("#preparacao")).toContainText("observacoes.csv");
  await page.goBack();
  await expect(page.locator("#pesquisa .dataset-detail")).toBeVisible();
  expect(calls).toBe(1);
});
test("URLs diretos, menu, páginas informativas e página desconhecida", async ({
  page,
}) => {
  for (const [path, title] of [
    ["/repositorios", "Catálogo de repositórios"],
    ["/colecoes", "Coleções e histórico"],
    ["/sobre", "Dados abertos. Ideias em movimento."],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      scan.violations.map((item) => ({
        id: item.id,
        targets: item.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
  const menu = page.getByRole("button", { name: "Abrir navegação" });
  if (await menu.isVisible()) {
    await menu.click();
    await expect(
      page.getByRole("navigation", { name: "Navegação principal" }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Início", exact: true })
      .focus();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await menu.click();
    await page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "O projeto", exact: true })
      .click();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  }
  await page.goto("/pagina-inexistente");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "não foi encontrada",
  );
  await page.getByRole("link", { name: "Voltar ao início" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/#pesquisa");
  await expect(page).toHaveURL(/\/pesquisa$/);
  await expect(page.getByLabel("O que procura?")).toBeVisible();
});
