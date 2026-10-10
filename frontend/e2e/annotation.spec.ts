import { expect, test } from "@playwright/test";
test("edits and recovers versioned annotation without replacing source metadata", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const headers = { "X-ADS-Request": "1" };
  const imported = await page.request.post(
    "/api/preparations?name=anotacao.csv&rights_confirmed=true",
    { headers, data: "x,y\n1,2\n3,4\n" },
  );
  const value = await imported.json();
  await page.reload();
  const form = page.locator("section[aria-labelledby='annotation-title']");
  for (const [label, text] of [
    ["Título do dataset preparado", "Observações documentadas"],
    ["Finalidade e uso previsto", "Estudar medições"],
    ["Autoria das anotações", "Grupo ADS"],
    ["Limitações conhecidas", "Amostra pequena"],
    ["Possíveis enviesamentos", "Representatividade limitada"],
    ["Significado de x", "Entrada observada"],
    ["Significado de y", "Medição alvo"],
  ])
    await form.getByLabel(label, { exact: true }).fill(text);
  await form.getByLabel("Tarefa documentada").selectOption("unsupervised");
  await form.getByLabel("Tarefa documentada").selectOption("regression");
  await form
    .getByRole("button", { name: "Guardar dicionário e contexto" })
    .click();
  await expect(form).toContainText("Anotação guardada: versão 1.");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(form).toContainText("Annotation saved: version 1.");
  await page.getByRole("button", { name: "Português", exact: true }).click();
  await expect(form).toContainText("Anotação guardada: versão 1.");
  await page.reload();
  await expect(form.getByLabel("Finalidade e uso previsto")).toHaveValue(
    "Estudar medições",
  );
  await form.getByLabel("Finalidade e uso previsto").fill("Finalidade revista");
  await form
    .getByRole("button", { name: "Guardar dicionário e contexto" })
    .click();
  await expect(form).toContainText("Anotação guardada: versão 2.");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.request.delete(`/api/preparations/${value.id}`, { headers });
});
