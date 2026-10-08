import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const output = fileURLToPath(
  new URL("../../docs/images/instalacao/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await page.goto(process.env.ADS_WEB_URL ?? "http://127.0.0.1:5181", {
    waitUntil: "networkidle",
  });
  await page
    .getByRole("status")
    .filter({ hasText: "Serviço disponível" })
    .waitFor();
  await page.screenshot({ path: output + "/01-checkout-limpo.png" });
} finally {
  await browser.close();
}
