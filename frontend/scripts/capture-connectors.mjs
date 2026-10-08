import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const base = process.env.ADS_API_URL ?? "http://127.0.0.1:8011";
const output = fileURLToPath(
  new URL("../../docs/images/conectores/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await page.goto(`${base}/docs`, { waitUntil: "networkidle" });
  await page.screenshot({
    path: `${output}/01-api-fontes.png`,
    fullPage: true,
  });
  const captures = [];
  for (const [source, id] of [
    ["openaire", "doi_________::49947e5d1a303ddc1a24a0284b4eb671"],
    ["zenodo", "23077368"],
  ]) {
    const url = `${base}/api/sources/${source}/datasets/${encodeURIComponent(id)}`;
    const response = await page.goto(url, { waitUntil: "networkidle" });
    if (response.status() !== 200)
      throw new Error(`${source}: HTTP ${response.status()}`);
    const data = JSON.parse(await page.locator("body").innerText());
    await page.evaluate(() => {
      const pre = document.querySelector("pre");
      if (pre)
        pre.textContent = JSON.stringify(JSON.parse(pre.textContent), null, 2);
      document.body.style.fontSize = "16px";
    });
    await page.screenshot({ path: `${output}/02-${source}-ficha.png` });
    captures.push({
      source,
      id,
      status: response.status(),
      title: data.title,
      doi: data.doi,
    });
  }
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseURL: base,
        context:
          "API local com consultas reais às fontes; sem respostas simuladas.",
        captures,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
