import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const base = "http://127.0.0.1:5180";
const output = new URL("../../docs/images/research91-92/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 1050 },
  reducedMotion: "reduce",
});
const headers = { "X-ADS-Request": "1" };
let collection, preparation;
const layouts = [];
async function json(response) {
  if (!response.ok()) throw new Error(await response.text());
  return response.json();
}
async function shot(name, selector, maxHeight) {
  const region = page.locator(selector).first();
  await region.scrollIntoViewIfNeeded();
  if (!maxHeight)
    return region.screenshot({
      path: new URL(name + ".png", output).pathname,
      style: ".header {visibility:hidden}",
    });
  const box = await region.boundingBox(),
    y = await page.evaluate(() => scrollY);
  await page.screenshot({
    fullPage: true,
    path: new URL(name + ".png", output).pathname,
    clip: {
      x: box.x,
      y: box.y + y,
      width: box.width,
      height: Math.min(box.height, maxHeight),
    },
    style: ".header {visibility:hidden}",
  });
}
async function layout(flow) {
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1050 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    layouts.push({
      flow,
      width,
      overflow: await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
    });
  }
}
try {
  await page.goto(base + "/colecoes");
  collection = (
    await json(
      await page.request.post(base + "/api/collections", {
        headers,
        data: { name: "Demonstração — pesquisa rastreável" },
      }),
    )
  ).id;
  await page.reload();
  await page.goto(base + "/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  const pending = page.waitForResponse((r) =>
    r.url().includes("/api/datasets?"),
  );
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  const searchResponse = await pending,
    result = await json(searchResponse);
  await page
    .getByRole("button", {
      name: "Guardar pesquisa em Demonstração — pesquisa rastreável",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Pesquisa guardada", exact: true })
    .waitFor();
  await page.goto(base + "/colecoes");
  await page.locator(".history-entry").waitFor();
  await shot("01-historico", ".search-history");
  await page.locator(".history-entry summary").first().click();
  await shot("02-indice", ".research-table-scroll", 850);
  await layout("historico");
  await page.setViewportSize({ width: 393, height: 852 });
  await shot("03-historico-mobile", ".history-entry", 1400);
  await page.setViewportSize({ width: 1440, height: 1050 });
  const csv = "x,y,site\n1,2,A\n1,2,A\n,3,A\n4,8,A\n";
  preparation = (
    await json(
      await page.request.post(
        base +
          "/api/preparations?name=exemplo_sintetico_artigo.csv&rights_confirmed=true",
        { headers, data: csv },
      ),
    )
  ).id;
  await page.goto(base + "/preparacao");
  const advice = page.locator(".preparation-advice");
  await advice
    .getByLabel("Tarefa para orientar as recomendações")
    .selectOption("regression");
  await advice.getByLabel("Coluna alvo do diagnóstico").selectOption("y");
  await advice
    .getByRole("button", { name: "Analisar e recomendar", exact: true })
    .click();
  await advice.locator("#decision-duplicates").selectOption("accept");
  await advice
    .locator("#note-duplicates")
    .fill(
      "Ensaio com dados sintéticos: repetição introduzida para demonstrar a revisão.",
    );
  await advice
    .getByRole("button", { name: "Guardar decisões da revisão" })
    .click();
  await advice
    .getByText("Decisões guardadas. Os dados não foram alterados.", {
      exact: true,
    })
    .waitFor();
  await shot("04-preparacao-assistida", ".preparation-advice", 1250);
  await shot("05-evidencia-e-risco", ".advice-recommendation");
  await shot("06-avaliacao", ".advice-evaluation");
  await advice
    .getByText("Histórico de decisões guardadas", { exact: false })
    .click();
  await shot("07-decisoes", ".advice-review-history");
  await layout("assistencia");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await shot("08-english", ".advice-recommendation");
  await page.getByRole("button", { name: "Português", exact: true }).click();
  await page.setViewportSize({ width: 393, height: 852 });
  await shot("09-assistencia-mobile", ".advice-recommendation");
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        captured_at: new Date().toISOString(),
        search: {
          query: "climate",
          real_api_response: true,
          sources: result.sources,
          returned_count: result.returned_count,
        },
        preparation:
          "Explicit synthetic local CSV with 4 rows; no scientific claims",
        layouts,
      },
      null,
      2,
    ),
  );
  if (layouts.some((x) => x.overflow))
    throw new Error("Horizontal page overflow");
  console.log(
    "9 capturas; 10 verificações de largura; pesquisa real e CSV sintético identificado.",
  );
} finally {
  if (collection)
    await page.request.delete(base + "/api/collections/" + collection, {
      headers,
    });
  if (preparation)
    await page.request.delete(base + "/api/preparations/" + preparation, {
      headers,
    });
  await browser.close();
}
