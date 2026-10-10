import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../../docs/images/relacoes74/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
let collection;
try {
  await page.goto("http://127.0.0.1:5180/colecoes");
  const created = await page.request.post(
    "http://127.0.0.1:5180/api/collections",
    {
      headers: { "X-ADS-Request": "1" },
      data: { name: "Verificação de relações OpenAIRE" },
    },
  );
  if (!created.ok()) throw new Error(await created.text());
  collection = (await created.json()).id;
  const saved = await page.request.post(
    `http://127.0.0.1:5180/api/collections/${collection}/items`,
    {
      headers: { "X-ADS-Request": "1" },
      data: {
        source: "openaire",
        external_id: "doi_________::49947e5d1a303ddc1a24a0284b4eb671",
      },
    },
  );
  if (!saved.ok()) throw new Error(await saved.text());
  await page.reload();
  await page
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha guardada/ })
    .click();
  const region = page.getByRole("region", { name: / · OpenAIRE$/ });
  const responsePromise = page.waitForResponse((r) =>
    r.url().includes("/api/relations/openaire?"),
  );
  await region
    .getByRole("button", {
      name: "Consultar relações no OpenAIRE",
      exact: true,
    })
    .click();
  const response = await responsePromise;
  const result = await response.json();
  await region
    .getByText("OpenAIRE ScholeXplorer · CC-BY", { exact: false })
    .waitFor();
  await region.screenshot({
    style: ".header { visibility: hidden; }",
    path: new URL("01-relacoes-reais.png", output).pathname,
  });
  await page.getByRole("button", { name: "English", exact: true }).click();
  await region.screenshot({
    style: ".header { visibility: hidden; }",
    path: new URL("02-relacoes-ingles.png", output).pathname,
  });
  await page.setViewportSize({ width: 393, height: 852 });
  await region.screenshot({
    style: ".header { visibility: hidden; }",
    path: new URL("03-mobile.png", output).pathname,
  });
  const layouts = [];
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1050 });
    layouts.push({
      width,
      overflow: await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
    });
  }
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        captured_at: new Date().toISOString(),
        source:
          "Real OpenAIRE Graph snapshot and ScholeXplorer responses; no mocked network",
        result,
        layouts,
      },
      null,
      2,
    ),
  );
  if (layouts.some((l) => l.overflow)) throw new Error("Page overflow");
  console.log(`${result.items.length} relações reais; 3 capturas; 5 layouts.`);
} finally {
  if (collection)
    await page.request.delete(
      `http://127.0.0.1:5180/api/collections/${collection}`,
      { headers: { "X-ADS-Request": "1" } },
    );
  await browser.close();
}
