import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/comparacao/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto(new URL("/colecoes", baseURL).href, {
    waitUntil: "networkidle",
  });
  const section = page.locator("#colecoes");
  await section
    .getByLabel("Nova coleção", { exact: true })
    .fill("Clima — comparação de fontes");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await section.getByText("Coleção criada.", { exact: true }).waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-criar-colecao.png` });
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("zenodo");
  const pending = page.waitForResponse(
    (r) => r.url().includes("/api/datasets?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const response = await pending;
  if (!response.ok()) throw new Error("Pesquisa real indisponível");
  const result = await response.json();
  await page
    .getByRole("button", { name: /Guardar em Clima/ })
    .first()
    .click();
  await section
    .getByText("Dataset guardado na coleção.", { exact: true })
    .waitFor();
  await page
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("openaire");
  const secondPending = page.waitForResponse(
    (r) => r.url().includes("/api/datasets?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const secondResponse = await secondPending;
  if (!secondResponse.ok())
    throw new Error("Pesquisa real OpenAIRE indisponível");
  const secondResult = await secondResponse.json();
  await page
    .getByRole("button", { name: /Guardar em Clima/ })
    .first()
    .click();
  await section
    .getByText("Dataset guardado na coleção.", { exact: true })
    .waitFor();
  const comparison = page.locator(".comparison");
  await comparison.getByRole("checkbox").nth(0).check();
  await comparison.getByRole("checkbox").nth(1).check();
  await comparison
    .getByRole("button", { name: "Comparar datasets (2)", exact: true })
    .click();
  await comparison.getByRole("table").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-comparacao-fontes.png` });
  await comparison
    .getByRole("row", { name: /^Licença/ })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-valores-por-fonte.png` });
  const mobile = await browser.newContext({
    ...devices["Pixel 7"],
    storageState: await context.storageState(),
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(new URL("/colecoes", baseURL).href, {
    waitUntil: "networkidle",
  });
  const mobileComparison = mobilePage.locator(".comparison");
  await mobileComparison.getByRole("checkbox").nth(0).check();
  await mobileComparison.getByRole("checkbox").nth(1).check();
  await mobileComparison
    .getByRole("button", { name: "Comparar datasets (2)", exact: true })
    .click();
  await mobileComparison.getByRole("table").scrollIntoViewIfNeeded();
  await mobilePage.screenshot({ path: `${output}/04-comparacao-mobile.png` });
  if (
    await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    )
  )
    throw new Error("Deslocamento horizontal da página móvel");
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseURL,
        context:
          "Pesquisa, seleção e comparação reais Zenodo/OpenAIRE, PostgreSQL local; mobile emulado partilha explicitamente a sessão da demonstração.",
        selected: [
          ...result.items[0].sources,
          ...secondResult.items[0].sources,
        ].map((s) => ({
          source: s.source,
          id: s.external_id,
          doi: s.doi,
        })),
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
