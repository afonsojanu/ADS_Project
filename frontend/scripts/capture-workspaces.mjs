import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../../docs/images/trabalho65/", import.meta.url),
  base = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage(),
    errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of [
      "/pesquisa",
      "/colecoes",
      "/preparacao",
      "/repositorios",
    ]) {
      await page.goto(base + route);
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page
        .getByRole("status")
        .filter({ hasText: "Serviço disponível" })
        .waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push({ width, route, overflow });
      if (overflow) throw Error(JSON.stringify(checks.at(-1)));
      if ([393, 1440].includes(width))
        await page.screenshot({
          path: new URL(width + "-" + route.slice(1) + ".png", output).pathname,
          fullPage: true,
        });
    }
  }
  await page.goto(base + "/colecoes");
  await page
    .getByLabel("Nova coleção", { exact: true })
    .fill("Estudo de demonstração");
  await page
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await page
    .locator(".collection-tile")
    .filter({ hasText: "Estudo de demonstração" })
    .waitFor();
  await page
    .locator(".collection-shelf")
    .screenshot({
      path: new URL("colecao-selecionada.png", output).pathname,
      style: ".header-shell{visibility:hidden}",
    });
  await page
    .getByRole("button", { name: "Eliminar coleção", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar eliminação", exact: true })
    .click();
  await page.goto(base + "/preparacao");
  await page
    .getByLabel("CSV local", { exact: true })
    .setInputFiles({
      name: "demonstracao.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "temperatura,humidade,classe\n" +
          Array.from(
            { length: 30 },
            (_, i) => `${18 + i},${70 - i},${i % 2 ? "A" : "B"}`,
          ).join("\n"),
      ),
    });
  await page.getByRole("checkbox", { name: /Li as condições/ }).check();
  await page
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await page
    .getByRole("heading", { name: "Perfil de demonstracao.csv", exact: true })
    .waitFor();
  await page.locator(".profile-metrics").scrollIntoViewIfNeeded();
  await page.screenshot({ path: new URL("perfil.png", output).pathname });
  if (errors.length) throw Error(errors.join("\n"));
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        context:
          "Aplicação Docker real, sem respostas simuladas. Coleção e CSV sintéticos de demonstração.",
        checks,
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("10 capturas reais; 20 verificações de largura.");
} finally {
  await browser.close();
}
