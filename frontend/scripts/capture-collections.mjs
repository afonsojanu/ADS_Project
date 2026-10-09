import { navigate } from "./navigation.mjs";
import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/colecoes/", import.meta.url),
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
    .fill("Clima — seleção para análise");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await section.getByText("Coleção criada.", { exact: true }).waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-criar-colecao.png` });
  await navigate(page, "/pesquisa");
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
  await navigate(page, "/colecoes");
  await section
    .getByText("Dataset guardado na coleção.", { exact: true })
    .waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-selecao-guardada.png` });
  await page.reload({ waitUntil: "networkidle" });
  await section
    .getByRole("button", { name: /Ver ficha guardada/ })
    .first()
    .click();
  await section.locator(".dataset-detail .detail-card").first().waitFor();
  await section.locator(".dataset-detail").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-ficha-persistida.png` });
  const mobile = await browser.newContext({
    ...devices["Pixel 7"],
    storageState: await context.storageState(),
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(new URL("/colecoes", baseURL).href, {
    waitUntil: "networkidle",
  });
  await mobilePage
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha guardada/ })
    .waitFor();
  await mobilePage.locator("#colecoes").scrollIntoViewIfNeeded();
  await mobilePage.screenshot({ path: `${output}/04-colecao-mobile.png` });
  if (
    await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    )
  )
    throw new Error("Deslocamento horizontal móvel");
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseURL,
        context:
          "Pesquisa e seleção reais Zenodo, PostgreSQL local; mobile emulado partilha explicitamente a sessão da demonstração.",
        selected: result.items[0].sources.map((s) => ({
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
