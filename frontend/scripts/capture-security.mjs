import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const output = fileURLToPath(
  new URL("../../docs/images/seguranca/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    baseURL: process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180",
  });
  const page = await context.newPage();
  await page.goto(
    new URL("/preparacao", process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180")
      .href,
  );
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV local", { exact: true }).setInputFiles({
    name: "invalido.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("invalid"),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  const responsePromise = page.waitForResponse(
    (r) =>
      r.url().includes("/api/preparations?") && r.request().method() === "POST",
  );
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  const response = await responsePromise;
  await section.getByRole("alert").waitFor();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-validacao.png` });
  const privateResponse = await context.request.get("/api/preparations");
  const cookie = (await context.cookies()).find(
    (c) => c.name === "ads_session",
  );
  await writeFile(
    `${output}/verificacao.json`,
    JSON.stringify(
      {
        captured_at: new Date().toISOString(),
        invalid_upload_status: response.status(),
        cache_control: privateResponse.headers()["cache-control"],
        session_cookie: {
          httpOnly: cookie?.httpOnly,
          sameSite: cookie?.sameSite,
        },
        limits: await (
          await context.request.get("/api/preparation-limits")
        ).json(),
      },
      null,
      2,
    ),
  );
  await context.close();
} finally {
  await browser.close();
}
