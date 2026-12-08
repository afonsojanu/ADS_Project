import { expect, test } from "@playwright/test";
test("previews cleaning and restores confirmed configuration", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "limpeza.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,value,label\n1,2,A\n2,,B\n1,2,A\n3,4,A\n"),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  const cleaning = section.locator("section[aria-labelledby='cleaning-title']");
  await cleaning.getByRole("checkbox", { name: "id", exact: true }).uncheck();
  await cleaning
    .getByRole("checkbox", { name: /Remover linhas duplicadas/ })
    .check();
  await cleaning
    .getByLabel("Campos vazios", { exact: true })
    .selectOption("drop");
  await cleaning
    .getByRole("button", { name: "Pré-visualizar limpeza" })
    .click();
  await expect(cleaning).toContainText("4 → 2 linhas");
  await expect(cleaning).toContainText("Nenhuma alteração foi guardada ainda.");
  await cleaning.getByRole("button", { name: "Confirmar limpeza" }).click();
  await expect(cleaning).toHaveCount(1);
  await expect(cleaning).toContainText("Limpeza guardada: 4 → 2 linhas");
  await page.reload();
  await expect(cleaning).toHaveCount(1);
  await expect(cleaning).toContainText("Limpeza guardada: 4 → 2 linhas");
  await expect(
    cleaning.getByRole("checkbox", { name: "id", exact: true }),
  ).not.toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await section
    .getByRole("button", {
      name: "Eliminar preparação e ficheiros",
      exact: true,
    })
    .click();
  await section
    .getByRole("button", {
      name: "Confirmar eliminação da preparação",
      exact: true,
    })
    .click();
});
