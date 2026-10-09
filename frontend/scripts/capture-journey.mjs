import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../../docs/images/percurso/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [],
    checks = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const base = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
  for (const [route, name] of [
    ["/pesquisa", "01-pesquisa"],
    ["/colecoes", "02-colecoes"],
    ["/preparacao", "03-preparacao"],
  ]) {
    await page.goto(base + route);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.screenshot({
      path: new URL(name + ".png", output).pathname,
      fullPage: true,
    });
  }
  await page.getByLabel("CSV local", { exact: true }).setInputFiles({
    name: "demonstracao.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "temperatura,humidade,classe\n18,70,A\n20,65,B\n18,70,A\n,62,B\n",
    ),
  });
  await page.getByRole("checkbox", { name: /Li as condições/ }).check();
  await page
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await page
    .getByRole("heading", { name: "Perfil de demonstracao.csv", exact: true })
    .waitFor();
  await page
    .locator(".profile-result")
    .screenshot({ path: new URL("04-perfil.png", output).pathname });
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/pesquisa", "/colecoes", "/preparacao"]) {
      await page.goto(base + route);
      await page.getByRole("heading", { level: 1 }).waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push({ width, route, overflow });
      if (overflow) throw Error(JSON.stringify(checks.at(-1)));
    }
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(base + "/pesquisa");
  await page.screenshot({
    path: new URL("05-mobile.png", output).pathname,
    fullPage: true,
  });
  if (errors.length) throw Error(errors.join("\n"));
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        context:
          "Aplicação Docker local, sem respostas simuladas. CSV sintético para demonstração.",
        checks,
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("5 capturas reais; 15 verificações de largura.");
} finally {
  await browser.close();
}
