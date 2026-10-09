import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/metadados/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto(new URL("/pesquisa", baseURL).href, {
    waitUntil: "networkidle",
  });
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("zenodo");
  await page
    .getByRole("combobox", { name: "Acesso", exact: true })
    .selectOption("open");
  await page
    .getByRole("combobox", { name: "Licença específica (Zenodo)" })
    .selectOption("cc-by-4.0");
  await page
    .getByRole("combobox", { name: "Formato de ficheiro (Zenodo)" })
    .selectOption("csv");
  const pending = page.waitForResponse(
    (r) => r.url().includes("/api/datasets?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const response = await pending;
  if (response.status() !== 200) throw new Error("Consulta real indisponível");
  const result = await response.json();
  if (!result.items.length) throw new Error("Não há datasets para capturar");
  await page
    .getByRole("heading", { name: "Resultados para “climate”" })
    .waitFor();
  await page.locator("#pesquisa").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-filtros-reais.png` });
  await page
    .getByRole("button", { name: /Ver ficha/ })
    .first()
    .click();
  await page.locator(".dataset-detail .detail-card").first().waitFor();
  if (await page.getByText(/Não foi possível atualizar:/).count())
    throw new Error("A ficha real não foi atualizada");
  await page.locator(".dataset-detail").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-ficha-real.png` });
  await page
    .getByRole("heading", { name: "Distribuições", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-distribuicoes-reais.png` });
  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(new URL("/pesquisa", baseURL).href, {
    waitUntil: "networkidle",
  });
  await mobilePage.getByLabel("O que procura?").fill("climate");
  await mobilePage
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("zenodo");
  await mobilePage.getByRole("button", { name: "Pesquisar datasets" }).click();
  await mobilePage
    .getByRole("button", { name: /Ver ficha/ })
    .first()
    .click();
  await mobilePage.locator(".dataset-detail .detail-card").first().waitFor();
  await mobilePage.locator(".dataset-detail").scrollIntoViewIfNeeded();
  await mobilePage.screenshot({ path: `${output}/04-ficha-mobile.png` });
  const width = await mobilePage.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  if (width.page > width.viewport)
    throw new Error("Deslocamento horizontal na ficha móvel");
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseURL,
        context:
          "Filtros globais e fichas reais Zenodo; sem respostas simuladas. Mobile emulado Pixel 7.",
        query: "climate",
        filters: {
          source: "zenodo",
          access: "open",
          license: "cc-by-4.0",
          format: "csv",
        },
        selected: result.items[0].sources.map((s) => ({
          source: s.source,
          id: s.external_id,
          doi: s.doi,
        })),
        sources: result.sources,
      },
      null,
      2,
    ) + "\n",
  );
  await mobile.close();
  await context.close();
} finally {
  await browser.close();
}
