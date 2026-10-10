import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../../docs/images/idiomas71/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 1050 },
    }),
    errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5180/");
  await page.getByRole("button", { name: "English", exact: true }).click();
  const copy = {};
  for (const route of [
    "/",
    "/pesquisa",
    "/colecoes",
    "/preparacao",
    "/repositorios",
    "/sobre",
    "/diagrama",
  ]) {
    await page.goto("http://127.0.0.1:5180" + route);
    await page.getByRole("heading", { level: 1 }).waitFor();
    copy[route] = await page.locator("main").innerText();
    if (route === "/")
      await page.screenshot({
        path: new URL("01-inicio-ingles.png", output).pathname,
      });
    if (route === "/diagrama") {
      await page.getByRole("tab", { name: "How it is built" }).click();
      await page.locator(".diagram-panel").screenshot({
        path: new URL("02-diagrama-ingles.png", output).pathname,
        style: ".header-shell{visibility:hidden}",
      });
    }
  }
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    for (const language of ["pt", "en"]) {
      await page
        .locator(`.language-selector button[data-language="${language}"]`)
        .click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push({ width, language, overflow });
      if (overflow) throw Error(JSON.stringify(checks.at(-1)));
      if (width === 393 && language === "en")
        await page.screenshot({
          path: new URL("03-mobile-ingles.png", output).pathname,
        });
    }
  }
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify({ checks, errors, copy }, null, 2) + "\n",
  );
  if (errors.length) throw Error(errors.join("\n"));
  console.log("7 páginas; 10 layouts; 3 capturas.");
} finally {
  await browser.close();
}
