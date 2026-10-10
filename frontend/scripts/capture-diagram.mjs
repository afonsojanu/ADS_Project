import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = new URL("../../docs/images/diagrama69/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 1050 },
    }),
    errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5180/diagrama");
  await page
    .getByRole("heading", {
      name: "Da pergunta ao pacote preparado",
      exact: true,
    })
    .waitFor();
  await page.locator(".diagram-panel").scrollIntoViewIfNeeded();
  await page.locator(".diagram-panel").screenshot({
    path: new URL("01-utilizacao.png", output).pathname,
  });
  await page.getByRole("tab", { name: "Como está construída" }).click();
  await page.locator(".diagram-panel").scrollIntoViewIfNeeded();
  await page.locator(".diagram-panel").screenshot({
    path: new URL("02-arquitetura.png", output).pathname,
  });
  await page.getByRole("button", { name: "Apresentar", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({
    path: new URL("03-apresentacao.png", output).pathname,
  });
  await page.keyboard.press("Escape");
  for (const width of [320, 393, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const view of ["Como se utiliza", "Como está construída"]) {
      await page.getByRole("tab", { name: view, exact: true }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      checks.push({ width, view, overflow });
      if (overflow) throw Error(JSON.stringify(checks.at(-1)));
      if (width === 393)
        await page.locator(".diagram-panel").screenshot({
          path: new URL(
            view === "Como se utiliza"
              ? "04-mobile-utilizacao.png"
              : "05-mobile-arquitetura.png",
            output,
          ).pathname,
          style: ".header-shell{visibility:hidden}",
        });
    }
  }
  if (errors.length) throw Error(errors.join("\n"));
  await writeFile(
    new URL("verificacao.json", output),
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        context:
          "Diagramas explicativos da aplicação real, sem tráfego simulado.",
        checks,
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("5 capturas; 10 layouts verificados.");
} finally {
  await browser.close();
}
