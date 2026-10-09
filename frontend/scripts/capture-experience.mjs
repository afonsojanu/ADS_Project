import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { navigate } from "./navigation.mjs";
const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/experiencia/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const errors = [],
  checks = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(baseURL);
  await page
    .getByRole("status")
    .filter({ hasText: "Serviço disponível" })
    .waitFor();
  await page.screenshot({ path: `${output}/01-inicio.png` });
  await page
    .locator(".home-workflow")
    .screenshot({ path: `${output}/02-percurso.png` });
  for (const [path, name] of [
    ["/pesquisa", "03-pesquisa"],
    ["/colecoes", "04-colecoes"],
    ["/preparacao", "05-preparacao"],
    ["/repositorios", "06-repositorios"],
    ["/sobre", "07-projeto"],
  ]) {
    await navigate(page, path);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.screenshot({ path: `${output}/${name}.png` });
  }
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
      "/pesquisa",
      "/colecoes",
      "/preparacao",
      "/repositorios",
      "/sobre",
    ]) {
      await navigate(page, path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push({ width, path, overflow });
      if (overflow)
        throw new Error(`Deslocamento horizontal a ${width}px em ${path}`);
    }
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await navigate(page, "/");
  await page.screenshot({ path: `${output}/08-inicio-mobile.png` });
  await page.getByRole("button", { name: "Abrir navegação" }).click();
  await page.screenshot({ path: `${output}/09-menu-mobile.png` });
  await navigate(page, "/pesquisa");
  await page.screenshot({ path: `${output}/10-pesquisa-mobile.png` });
  await navigate(page, "/");
  await page.setViewportSize({ width: 320, height: 740 });
  await page
    .locator(".dataset-map")
    .screenshot({ path: `${output}/11-globo-320.png` });
  if (errors.length) throw new Error(errors.join("\n"));
  await writeFile(
    `${output}/verificacao.json`,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseURL,
        context:
          "Capturas da aplicação local real; sem simulação de respostas ou de resultados de pesquisa.",
        checks,
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    `Capturas guardadas. ${checks.length} verificações de largura sem deslocamento horizontal.`,
  );
} finally {
  await browser.close();
}
