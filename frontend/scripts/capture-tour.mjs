import { navigate } from "./navigation.mjs";
import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const output = fileURLToPath(
  new URL("../../docs/images/visita-guiada/", import.meta.url),
);
const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page
    .getByRole("status")
    .filter({ hasText: "Serviço disponível" })
    .waitFor();
  await page.screenshot({
    path: `${output}/01-inicio-desktop.png`,
    fullPage: true,
  });
  await navigate(page, "/sobre");
  await page
    .locator(".sources-section")
    .screenshot({ path: `${output}/02-fontes.png` });
  await page
    .locator("#percurso")
    .screenshot({ path: `${output}/03-percurso-previsto.png` });

  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(baseURL, { waitUntil: "networkidle" });
  await mobilePage
    .getByRole("status")
    .filter({ hasText: "Serviço disponível" })
    .waitFor();
  await mobilePage.screenshot({
    path: `${output}/04-inicio-mobile.png`,
    fullPage: true,
  });
  await mobilePage.screenshot({
    path: `${output}/04-mobile-primeiro-ecra.png`,
  });
  await mobile.close();

  const offline = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const offlinePage = await offline.newPage();
  await offlinePage.route("**/api/ready", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"status":"unavailable","version":"0.1.0"}',
    }),
  );
  await offlinePage.goto(baseURL, { waitUntil: "networkidle" });
  await offlinePage
    .getByRole("status")
    .filter({ hasText: "Serviço indisponível" })
    .waitFor();
  await offlinePage.screenshot({
    path: `${output}/05-indisponibilidade-simulada.png`,
  });
  await offline.close();

  const response = await context.request.get(`${baseURL}/api/ready`);
  if (response.status() !== 200)
    throw new Error("A instalação não está pronta.");
  const readiness = await response.json();
  await page.setViewportSize({ width: 980, height: 180 });
  await page.goto(`${baseURL}/api/ready`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    document.body.style.zoom = "2";
  });
  await page.screenshot({ path: `${output}/06-api-prontidao.png` });
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        applicationCommit: execFileSync("git", ["rev-parse", "HEAD"], {
          encoding: "utf8",
        }).trim(),
        baseURL,
        readiness,
        screenshots: [
          {
            file: "01-inicio-desktop.png",
            context: "Página real, 1440 px, captura integral.",
          },
          {
            file: "02-fontes.png",
            context: "Secção real com ligações aos três serviços externos.",
          },
          {
            file: "03-percurso-previsto.png",
            context:
              "Secção real que apresenta funcionalidades futuras, marcadas Em desenvolvimento.",
          },
          {
            file: "04-inicio-mobile.png",
            context: "Página real, emulação Pixel 7, captura integral.",
          },
          {
            file: "04-mobile-primeiro-ecra.png",
            context: "Página real, primeiro ecrã em emulação Pixel 7.",
          },
          {
            file: "05-indisponibilidade-simulada.png",
            context:
              "Interface real com resposta HTTP 503 simulada apenas no navegador; PostgreSQL não foi desligado.",
          },
          {
            file: "06-api-prontidao.png",
            context:
              "Resposta real do endpoint /api/ready, HTTP 200, zoom de leitura 200%.",
          },
        ],
      },
      null,
      2,
    ) + "\n",
  );
  await context.close();
  console.log(`Sete capturas guardadas em ${output}`);
} finally {
  await browser.close();
}
