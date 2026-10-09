import { navigate } from "./navigation.mjs";
import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/descoberta/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const records = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto(new URL("/pesquisa", baseURL).href, {
    waitUntil: "networkidle",
  });
  await page.getByLabel("O que procura?").fill("climate");
  const responsePromise = page.waitForResponse(
    (r) => r.url().includes("/api/datasets?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const response = await responsePromise;
  if (response.status() !== 200) throw new Error("Pesquisa real indisponível");
  const result = await response.json();
  await page
    .getByRole("heading", { name: "Resultados para “climate”" })
    .waitFor();
  await page.locator("#pesquisa").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-pesquisa-desktop.png` });
  records.push({
    file: "01-pesquisa-desktop.png",
    context: "Pesquisa real OpenAIRE e Zenodo.",
    complete: result.complete,
    sources: result.sources,
  });
  await page.getByRole("button", { name: "Resultados seguintes" }).click();
  await page.getByText(/datasets nesta página · página 2/).waitFor();
  await page.locator("#pesquisa").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-paginacao-real.png` });
  await navigate(page, "/repositorios");
  await page.getByLabel("Nome do repositório").fill("Zenodo");
  await page.getByRole("button", { name: "Pesquisar repositórios" }).click();
  await page
    .getByRole("button", { name: "Consultar Zenodo", exact: true })
    .click();
  await page.getByRole("link", { name: "Ficha no re3data" }).waitFor();
  await page.locator("#repositorios").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-repositorio-real.png` });
  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(new URL("/pesquisa", baseURL).href, {
    waitUntil: "networkidle",
  });
  await mobilePage.getByLabel("O que procura?").fill("climate");
  await mobilePage.getByRole("button", { name: "Pesquisar datasets" }).click();
  await mobilePage
    .getByRole("heading", { name: "Resultados para “climate”" })
    .waitFor();
  await mobilePage.locator("#pesquisa").scrollIntoViewIfNeeded();
  await mobilePage.screenshot({ path: `${output}/04-pesquisa-mobile.png` });
  const width = await mobilePage.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  if (width.page > width.viewport) throw new Error("Overflow em mobile");
  await mobile.close();
  const partial = {
    ...result,
    complete: false,
    sources: result.sources.map((s) =>
      s.source === "openaire"
        ? { ...s, total: null, error: "SOURCE_TIMEOUT", has_next: false }
        : s,
    ),
    items: result.items.filter((i) =>
      i.sources.every((s) => s.source === "zenodo"),
    ),
  };
  partial.returned_count = partial.items.length;
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({ json: partial }),
  );
  await navigate(page, "/pesquisa");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page
    .getByText("Pesquisa parcial. Uma das fontes não respondeu.")
    .waitFor();
  await page.locator("#pesquisa").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/05-falha-simulada.png` });
  records.push({
    file: "05-falha-simulada.png",
    context:
      "Timeout OpenAIRE simulado apenas no navegador; registos Zenodo conservados da resposta real.",
  });
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      { capturedAt: new Date().toISOString(), baseURL, records },
      null,
      2,
    ) + "\n",
  );
  await context.close();
} finally {
  await browser.close();
}
