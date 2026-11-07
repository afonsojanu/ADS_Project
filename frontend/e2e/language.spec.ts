import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function language(page: Page, next: "pt" | "en") {
  await page
    .locator(`.language-selector button[data-language="${next}"]`)
    .click();
}
async function navigate(page: Page, path: string) {
  const menu = page.locator(".menu-toggle");
  if (await menu.isVisible()) await menu.click();
  await page.locator("#main-navigation").locator(`a[href="${path}"]`).click();
}

test("idioma persiste em todas as páginas, atualiza acessibilidade e o SVG", async ({
  page,
}) => {
  await page.goto("/");
  await language(page, "en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Every discovery opens new connections.",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "English", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const [path, title] of [
    ["/pesquisa", "Search datasets"],
    ["/colecoes", "Collections and history"],
    ["/preparacao", "Data preparation"],
    ["/repositorios", "Repository catalogue"],
    ["/sobre", "Open data. Ideas in motion."],
    ["/diagrama", "See how it all connects."],
  ]) {
    await navigate(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  }
  await expect(page).toHaveTitle("Diagram · ADS Project");
  await page.getByRole("tab", { name: "How it is built" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG", exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("ADS_diagram_architecture.svg");
  const stream = await download.createReadStream();
  const parts = [];
  for await (const part of stream!) parts.push(part);
  const svg = Buffer.concat(parts).toString();
  expect(svg).toContain("The pieces that make the journey possible");
  expect(svg).toContain("save assets");
  expect(svg).not.toContain("sessões e coleções");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    scan.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  await language(page, "pt");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Veja como tudo se liga.",
  );
  await expect(
    page.getByRole("tab", { name: "Como está construída" }),
  ).toHaveAttribute("aria-selected", "true");
});

test("trocar idioma conserva consulta, metadados originais e rascunhos", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/datasets?**", (route) => {
    calls++;
    return route.fulfill({
      json: {
        items: [
          {
            id: "language-source",
            title: "Limpar",
            description: "Descrição científica original em português.",
            doi: null,
            version: null,
            license: null,
            access: "open",
            conflicts: [],
            possible_matches: [],
            sources: [
              {
                source: "zenodo",
                external_id: "71",
                title: "Limpar",
                description: "Descrição científica original em português.",
                doi: null,
                access: "open",
                landing_urls: [],
                distributions: [],
              },
            ],
          },
        ],
        sources: [{ source: "zenodo", total: 1, error: null, has_next: false }],
        complete: true,
        returned_count: 1,
      },
    });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("saúde");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Limpar", exact: true }),
  ).toBeVisible();
  await language(page, "en");
  await expect(page.getByLabel("What are you looking for?")).toHaveValue(
    "saúde",
  );
  await expect(
    page.getByRole("heading", { name: "Limpar", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#pesquisa")).toContainText(
    "Descrição científica original em português.",
  );
  expect(calls).toBe(1);
  await navigate(page, "/colecoes");
  await page
    .getByLabel("New collection", { exact: true })
    .fill("Estudo em português");
  await language(page, "pt");
  await expect(page.getByLabel("Nova coleção", { exact: true })).toHaveValue(
    "Estudo em português",
  );
  await navigate(page, "/pesquisa");
  await expect(page.getByLabel("O que procura?")).toHaveValue("saúde");
  expect(calls).toBe(1);
});

test("idioma conserva ficheiro e autorização e traduz perfil e erros do servidor", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV local", { exact: true }).setInputFiles({
    name: "dados.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,valor,classe\n1,2,A\n2,,B\n"),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await language(page, "en");
  await expect
    .poll(() =>
      section
        .locator("input[type=file]")
        .evaluate((el) => (el as HTMLInputElement).files?.[0]?.name),
    )
    .toBe("dados.csv");
  await expect(
    section.getByRole("checkbox", { name: /I have read/ }),
  ).toBeChecked();
  await section
    .getByRole("button", { name: "Import and show profile", exact: true })
    .click();
  await expect(
    section.getByRole("heading", { name: "Profile of dados.csv", exact: true }),
  ).toBeVisible();
  await expect(section).toContainText(
    "Only empty fields; whitespace and tokens such as NA are preserved.",
  );
  await expect(
    section.getByRole("region", { name: "Column profile" }),
  ).toContainText("Inferred integer");
  await language(page, "pt");
  await expect(
    section.getByRole("heading", { name: "Perfil de dados.csv", exact: true }),
  ).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Descarregar original preservado" }),
  ).toBeVisible();
  await page.route("**/api/preparations?**", (route) =>
    route.fulfill({
      status: 422,
      json: { message: "O CSV está vazio ou não tem cabeçalho." },
    }),
  );
  await language(page, "en");
  await section.getByLabel("Local CSV", { exact: true }).setInputFiles({
    name: "empty.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(""),
  });
  await section.getByRole("checkbox", { name: /I have read/ }).check();
  await section
    .getByRole("button", { name: "Import and show profile", exact: true })
    .click();
  await expect(section.getByRole("alert")).toContainText(
    "The CSV is empty or has no header.",
  );
  await language(page, "pt");
  await expect(section.getByRole("alert")).toContainText(
    "O CSV está vazio ou não tem cabeçalho.",
  );
});
