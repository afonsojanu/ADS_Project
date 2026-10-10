import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("duas vistas, detalhes e percurso guiado mantêm explicação coerente", async ({
  page,
}) => {
  await page.goto("/diagrama");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Veja como tudo se liga.",
  );
  await expect(
    page.getByRole("tab", { name: "Como se utiliza" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: /03 \/ DECIDIR Comparar/ }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Detalhes da seleção" })
      .getByRole("heading", { name: "Comparar", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Percorrer o diagrama", exact: true })
    .click();
  await expect(
    page.getByText("Passo 1 de 8 · Descobrir", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Seguinte", exact: true }).click();
  await expect(
    page.getByText("Passo 2 de 8 · Guardar", { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Como está construída" }).click();
  await page
    .getByRole("button", { name: /PERSISTÊNCIA \/ PRIVADA PostgreSQL/ })
    .click();
  await expect(
    page.getByRole("complementary").filter({ hasText: "PostgreSQL" }),
  ).toContainText("BYTEA");
  await expect(
    page.getByText("Selecionado: PostgreSQL", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    scan.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
});

test("apresentação mantém teclado dentro do diálogo e recupera o foco", async ({
  page,
}) => {
  await page.goto("/diagrama");
  await page.getByRole("button", { name: "Apresentar", exact: true }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  await expect(
    modal.getByRole("button", { name: "Fechar apresentação" }),
  ).toBeFocused();
  await modal.getByRole("tab", { name: "Como está construída" }).click();
  await expect(
    modal.getByRole("tab", { name: "Como está construída" }),
  ).toHaveAttribute("aria-selected", "true");
  await modal
    .getByRole("button", { name: "Percorrer o diagrama", exact: true })
    .click();
  await modal.getByRole("button", { name: "Seguinte", exact: true }).click();
  await expect(
    modal.getByText("Passo 2 de 9 · Servidor web", { exact: true }),
  ).toBeVisible();
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    scan.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(modal).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Apresentar", exact: true }),
  ).toBeFocused();
});

test("zoom, separadores por teclado e SVG exportado são utilizáveis", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/diagrama");
  await page.getByRole("tab", { name: "Como se utiliza" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "Como está construída" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Repor zoom" }).click();
  await page.getByRole("button", { name: "Diminuir zoom" }).click();
  await expect(page.getByLabel("Zoom do diagrama")).toHaveText("80%");
  await page.getByRole("button", { name: "Repor zoom" }).click();
  await expect(page.getByLabel("Zoom do diagrama")).toHaveText("100%");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar SVG", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("ADS_diagrama_arquitetura.svg");
  const stream = await download.createReadStream();
  const parts = [];
  for await (const part of stream!) parts.push(part);
  const svg = Buffer.concat(parts).toString();
  expect(svg).toContain(
    "<title>As peças que tornam o percurso possível</title>",
  );
  expect(svg).toContain("PostgreSQL");
  expect(svg).toContain("marker-end");
  expect(svg).toContain("guardar ativos");
  await expect(
    page.getByRole("status").filter({ hasText: "Diagrama completo exportado" }),
  ).toBeVisible();
});

test("fluxo contínuo pode pausar e percurso automático avança sem alterar dados", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/diagrama");
  const particle = page.locator(".diagram-particle").first();
  const start = await particle.evaluate(
    (el) => getComputedStyle(el).offsetDistance,
  );
  await expect
    .poll(() => particle.evaluate((el) => getComputedStyle(el).offsetDistance))
    .not.toBe(start);
  await page.getByRole("button", { name: "Pausar animações" }).click();
  await expect(page.locator(".diagram-panel")).toHaveAttribute(
    "data-motion",
    "paused",
  );
  await expect
    .poll(() =>
      particle.evaluate((el) => getComputedStyle(el).animationPlayState),
    )
    .toBe("paused");
  await page.getByRole("button", { name: "Retomar animações" }).click();
  await page.clock.install();
  await page.getByRole("button", { name: "Percurso automático" }).click();
  await page.clock.fastForward(4600);
  await expect(
    page.getByText("Passo 2 de 8 · Guardar", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Seguinte", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Percurso automático" }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".diagram-panel")).toHaveAttribute(
    "data-motion",
    "paused",
  );
  await expect(particle).toBeHidden();
});

test("foco das ligações preserva seleção e arrastar o fundo desloca o mapa", async ({
  page,
  isMobile,
}) => {
  await page.goto("/diagrama");
  await page.getByRole("button", { name: "Focar seleção" }).click();
  const compare = page.getByRole("button", { name: /03 \/ DECIDIR Comparar/ });
  await expect(compare).toHaveClass(/is-muted/);
  await compare.click();
  await expect(compare).toHaveAttribute("aria-pressed", "true");
  await expect(compare).not.toHaveClass(/is-muted/);
  await page.getByRole("button", { name: "Focar seleção" }).click();
  await expect(page.locator(".diagram-edge.is-muted")).toHaveCount(0);
  if (isMobile) return;
  await page.getByRole("button", { name: "Repor zoom" }).click();
  await page.getByRole("button", { name: "Aumentar zoom" }).click();
  const map = page.getByRole("region", { name: /Mapa interativo/ });
  await map.scrollIntoViewIfNeeded();
  await map.evaluate((el) => {
    el.scrollLeft = 0;
    el.scrollTop = 0;
  });
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + 220, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 20, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(() => map.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(50);
  await expect(map).not.toHaveClass(/is-dragging/);
  await expect(compare).toHaveAttribute("aria-pressed", "true");
});
