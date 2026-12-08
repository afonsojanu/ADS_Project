import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function reach(page: Page, target: Locator) {
  for (let i = 0; i < 240; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Controlo inacessível por teclado");
}
async function activate(page: Page, target: Locator) {
  await reach(page, target);
  await page.keyboard.press("Enter");
}

test("complete preparation through the interface retains originals and produces a validated bundle", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const original =
    "x,y\n" + Array.from({ length: 30 }, (_, i) => `${i},${i * 2}`).join("\n");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "integracao.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(original),
  });
  await reach(page, section.getByRole("checkbox", { name: /Li as condições/ }));
  await page.keyboard.press("Space");
  const imported = page.waitForResponse(
    (r) =>
      r.url().includes("/api/preparations?") && r.request().method() === "POST",
  );
  await activate(
    page,
    section.getByRole("button", { name: "Importar e apresentar perfil" }),
  );
  const value = await (await imported).json();
  const progress = section.getByLabel("Estado da preparação");
  await expect(progress).toContainText("Original preservado");
  await expect(progress).toContainText("Perfil disponível");
  const cleaning = section.locator("section[aria-labelledby='cleaning-title']");
  await activate(
    page,
    cleaning.getByRole("button", { name: "Pré-visualizar limpeza" }),
  );
  await expect(
    cleaning.getByRole("heading", { name: "Antes de confirmar" }),
  ).toBeVisible();
  await activate(
    page,
    cleaning.getByRole("button", { name: "Confirmar limpeza" }),
  );
  await expect(cleaning).toContainText("Limpeza guardada:");
  await expect(progress).toContainText("Limpeza guardada");
  const split = section.locator("section[aria-labelledby='split-title']");
  const target = split.getByLabel("Coluna alvo", { exact: true });
  await reach(page, target);
  await page.keyboard.press("x");
  await page.keyboard.press("Tab");
  await expect(target).toHaveValue("x");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("y");
  await page.keyboard.press("Tab");
  await expect(target).toHaveValue("y");
  await activate(
    page,
    split.getByRole("button", { name: "Dividir e guardar partições" }),
  );
  await expect(
    split.getByRole("heading", { name: "Partições guardadas" }),
  ).toBeVisible();
  const annotation = section.locator(
    "section[aria-labelledby='annotation-title']",
  );
  for (const [label, text] of Object.entries({
    "Título do dataset preparado": "Medições sintéticas",
    "Finalidade e uso previsto": "Verificar o percurso integrado",
    "Autoria das anotações": "Grupo ADS",
    "Limitações conhecidas": "Dados sintéticos para teste",
    "Possíveis enviesamentos": "Não representam uma população",
    "Significado de x": "Entrada de teste",
    "Significado de y": "Resposta de teste",
  })) {
    await reach(page, annotation.getByLabel(label, { exact: true }));
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type(text);
  }
  await activate(
    page,
    annotation.getByRole("button", { name: "Guardar dicionário e contexto" }),
  );
  await expect(annotation).toContainText("Anotação guardada: versão 1.");
  const accessibility = await new AxeBuilder({ page })
    .include("#preparacao")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    accessibility.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  const pending = page.waitForEvent("download");
  await activate(
    page,
    section.getByRole("button", { name: "Validar e descarregar pacote ZIP" }),
  );
  const download = await pending;
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(section).toContainText("Pacote validado e descarregado.");
  const response = await page.request.get(
    `/api/preparations/${value.id}/original`,
  );
  expect(await response.text()).toBe(original);
  const prepared = await (
    await page.request.get(`/api/preparations/${value.id}`)
  ).json();
  expect(prepared.provenance.split_report.counts).toEqual({
    train: 21,
    validation: 4,
    test: 5,
  });
  await page.reload();
  await expect(
    section.getByRole("heading", {
      name: "Perfil de integracao.csv",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.request.delete(`/api/preparations/${value.id}`, {
    headers: { "X-ADS-Request": "1" },
  });
});
