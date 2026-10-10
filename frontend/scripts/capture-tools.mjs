import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const base = "http://127.0.0.1:5180";
const output = new URL("../../docs/images/ferramentas77-80/", import.meta.url);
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
async function capture(name, selector) {
  const region = page.locator(selector);
  await region.scrollIntoViewIfNeeded();
  await region.screenshot({
    path: new URL(name + ".png", output).pathname,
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
  await page.goto(base + "/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  const pending = page.waitForResponse((r) =>
    r.url().includes("/api/datasets?"),
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const result = await json(await pending);
  await page.locator(".dataset-card").first().waitFor();
  await page.locator(".dataset-card").first().scrollIntoViewIfNeeded();
  const grid = await page.locator(".dataset-grid").boundingBox();
  const first = await page.locator(".dataset-card").first().boundingBox();
  if (!grid || !first) throw new Error("Search cards not visible");
  const scrollY = await page.evaluate(() => window.scrollY);
  await page.screenshot({
    fullPage: true,
    path: new URL("01-pesquisa.png", output).pathname,
    clip: {
      x: grid.x,
      y: first.y + scrollY,
      width: grid.width,
      height: first.height,
    },
    style: ".header { visibility:hidden }",
  });
  await layout("pesquisa");
  await page
    .locator(".dataset-card")
    .first()
    .getByRole("button", { name: /^Ver ficha/ })
    .click();
  await page.locator(".source-dossier").first().waitFor();
  await capture("02-ficha", ".dataset-detail");
  await layout("ficha");
  await page.setViewportSize({ width: 393, height: 852 });
  await capture("03-ficha-mobile", ".dataset-detail");
  await page.setViewportSize({ width: 1440, height: 1050 });
  collection = (
    await json(
      await page.request.post(base + "/api/collections", {
        headers,
        data: { name: "Visita das ferramentas — demonstração" },
      }),
    )
  ).id;
  for (const item of result.items.slice(0, 2)) {
    const source = item.sources[0];
    await json(
      await page.request.post(base + `/api/collections/${collection}/items`, {
        headers,
        data: { source: source.source, external_id: source.external_id },
      }),
    );
  }
  await page.goto(base + "/colecoes");
  const comparison = page.locator(".comparison");
  await comparison.getByRole("checkbox").first().check();
  await comparison.getByRole("checkbox").nth(1).check();
  await comparison
    .getByRole("button", { name: "Comparar datasets (2)", exact: true })
    .click();
  await capture("04-comparacao", ".comparison");
  await comparison
    .getByRole("checkbox", { name: "Mostrar apenas diferenças" })
    .check();
  await capture("05-diferencas", ".comparison");
  await layout("comparacao");
  await page.goto(base + "/preparacao");
  const csv =
    "x,y\n" + Array.from({ length: 30 }, (_, i) => `${i},${i * 2}`).join("\n");
  preparation = (
    await json(
      await page.request.post(
        base +
          "/api/preparations?name=exemplo_demonstracao.csv&rights_confirmed=true",
        { headers, data: csv },
      ),
    )
  ).id;
  const path = base + `/api/preparations/${preparation}`;
  const plan = { columns: ["x", "y"] };
  const preview = await json(
    await page.request.post(path + "/cleaning/preview", {
      headers,
      data: plan,
    }),
  );
  await json(
    await page.request.post(path + "/cleaning/confirm", {
      headers,
      data: {
        plan,
        expected_sha256: preview.report.result_sha256,
        expected_revision: 0,
      },
    }),
  );
  await json(
    await page.request.post(path + "/split", {
      headers,
      data: { target: "y", expected_cleaning_revision: 1 },
    }),
  );
  await json(
    await page.request.put(path + "/annotations", {
      headers,
      data: {
        expected_version: 0,
        content: {
          title: "Exemplo de demonstração",
          task: "regression",
          target: "y",
          purpose: "Demonstração das ferramentas; dados sintéticos",
          author: "Grupo ADS",
          limitations: "30 linhas sintéticas, sem validade científica",
          biases: "Relação linear construída",
          fields: [
            {
              name: "x",
              meaning: "Entrada sintética",
              datatype: "integer",
              role: "feature",
            },
            {
              name: "y",
              meaning: "Alvo sintético",
              datatype: "integer",
              role: "target",
            },
          ],
          labels: {},
        },
      },
    }),
  );
  await page.reload();
  await page
    .locator(".preparation-overview")
    .getByText("Pronto a validar", { exact: true })
    .waitFor();
  await capture("06-preparacao", ".preparation-overview");
  await layout("preparacao");
  await page.setViewportSize({ width: 393, height: 852 });
  await capture("07-preparacao-mobile", ".preparation-overview");
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        captured_at: new Date().toISOString(),
        search: "Real OpenAIRE/Zenodo API responses, no network mocks",
        sources: result.sources,
        preparation:
          "Explicitly synthetic 30-row local demonstration CSV, no scientific claims",
        layouts,
      },
      null,
      2,
    ),
  );
  if (layouts.some((l) => l.overflow)) throw new Error("Horizontal overflow");
  console.log("7 capturas reais; 20 verificações de largura.");
} finally {
  if (collection)
    await page.request.delete(base + `/api/collections/${collection}`, {
      headers,
    });
  if (preparation)
    await page.request.delete(base + `/api/preparations/${preparation}`, {
      headers,
    });
  await browser.close();
}
