import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

test("assistance preserves human decisions, leaves data untouched and rejects stale revisions", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const headers = { "X-ADS-Request": "1" };
  const imported = await page.request.post(
    "/api/preparations?name=ensaio_assistido.csv&rights_confirmed=true",
    { headers, data: "x,y,site\n1,2,A\n1,2,A\n,3,A\n4,8,A\n" },
  );
  expect(imported.ok()).toBe(true);
  const id = (await imported.json()).id,
    path = "/api/preparations/" + id;
  let releaseInitial: (() => void) | undefined;
  const initialGate = new Promise<void>((resolve) => {
    releaseInitial = resolve;
  });
  let intercepted = false;
  await page.route("**/api/preparations/" + id + "/reviews", async (route) => {
    if (route.request().method() === "GET" && !intercepted) {
      intercepted = true;
      await initialGate;
      return route.fulfill({ json: [] });
    }
    return route.continue();
  });
  try {
    await page.reload();
    const advice = page.locator(".preparation-advice");
    await advice
      .getByLabel("Tarefa para orientar as recomendações")
      .selectOption("regression");
    await advice.getByLabel("Coluna alvo do diagnóstico").selectOption("y");
    await advice
      .getByRole("button", { name: "Analisar e recomendar", exact: true })
      .click();
    await expect(
      advice.getByRole("heading", {
        name: "Rever linhas duplicadas",
        exact: true,
      }),
    ).toBeVisible();
    await advice.locator("#decision-duplicates").selectOption("accept");
    await advice
      .locator("#note-duplicates")
      .fill("Repetição de importação confirmada para este ensaio.");
    await advice
      .getByRole("button", { name: "Guardar decisões da revisão" })
      .click();
    await expect(advice.getByRole("status")).toHaveText(
      "Decisões guardadas. Os dados não foram alterados.",
    );
    const delayed = page.waitForResponse(
      (r) => r.url().endsWith("/reviews") && r.request().method() === "GET",
    );
    releaseInitial?.();
    await delayed;
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await expect(advice).toContainText("Última revisão guardada: 1");
    let current = await (await page.request.get(path)).json();
    expect(current.provenance.cleaning_revision ?? 0).toBe(0);
    expect(current.provenance.cleaned_profile).toBeUndefined();
    const downloadPromise = page.waitForEvent("download");
    await advice.getByRole("button", { name: "Exportar plano JSON" }).click();
    const download = await downloadPromise;
    const plan = JSON.parse(await readFile((await download.path())!, "utf8"));
    expect(plan.files_included).toBe(false);
    expect(
      plan.latest_review.content.decisions.find(
        (d: { id: string }) => d.id === "duplicates",
      ).choice,
    ).toBe("accept");
    const scan = await new AxeBuilder({ page })
      .include(".preparation-advice")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(scan.violations).toEqual([]);
    await advice
      .getByRole("button", { name: "Usar opções sugeridas na limpeza" })
      .click();
    const cleaning = page.locator("#limpeza");
    await expect(
      cleaning.getByRole("checkbox", {
        name: "Remover linhas duplicadas nas colunas selecionadas",
      }),
    ).toBeChecked();
    await cleaning
      .getByRole("button", { name: "Pré-visualizar limpeza", exact: true })
      .click();
    await expect(
      cleaning.getByRole("heading", { name: "Antes de confirmar" }),
    ).toBeVisible();
    await cleaning
      .getByRole("button", { name: "Confirmar limpeza", exact: true })
      .click();
    await expect(cleaning).toContainText(
      "Limpeza confirmada. O original foi preservado.",
    );
    await expect(
      advice.getByRole("button", { name: "Guardar decisões da revisão" }),
    ).toBeDisabled();
    await expect(advice).toContainText("A preparação mudou.");
    current = await (await page.request.get(path)).json();
    expect(current.provenance.cleaning_revision).toBe(1);
    expect(current.provenance.cleaned_profile.duplicate_rows).toBe(0);
    await page.reload();
    await advice
      .getByText("Histórico de decisões guardadas", { exact: false })
      .click();
    await expect(advice).toContainText(
      "Repetição de importação confirmada para este ensaio.",
    );
    await expect(advice).toContainText(
      "Estas decisões referem-se a uma versão anterior",
    );
    await page.route("**/api/preparations/" + id, (route) =>
      route.fulfill({
        json: {
          ...current,
          status: "expired",
          expires_at: "2020-01-01T00:00:00Z",
        },
      }),
    );
    await page.reload();
    await expect(
      advice.getByRole("button", { name: "Exportar plano JSON" }),
    ).toBeEnabled();
    await expect(
      advice.getByRole("button", { name: "Analisar e recomendar" }),
    ).toBeDisabled();
    await advice
      .getByText("Histórico de decisões guardadas", { exact: false })
      .click();
    await expect(advice).toContainText(
      "Repetição de importação confirmada para este ensaio.",
    );
    await page.getByRole("button", { name: "English", exact: true }).click();
    await expect(
      advice.getByRole("heading", { name: "Assisted preparation" }),
    ).toBeVisible();
    await expect(advice).toContainText(
      "These decisions refer to an earlier preparation version.",
    );
  } finally {
    releaseInitial?.();
    await page.request.delete(path, { headers });
  }
});

test("reanalysis preserves draft and changing context requires an explicit choice", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const imported = await page.request.post(
    "/api/preparations?name=rascunho.csv&rights_confirmed=true",
    { headers: { "X-ADS-Request": "1" }, data: "x,y\n1,2\n1,2\n3,6\n" },
  );
  expect(imported.ok()).toBe(true);
  await page.reload();
  const advice = page.locator(".preparation-advice");
  await advice
    .getByRole("button", { name: "Analisar e recomendar", exact: true })
    .click();
  await advice.locator("#decision-duplicates").selectOption("reject");
  await advice
    .locator("#note-duplicates")
    .fill("Medições repetidas intencionalmente.");
  await advice
    .getByRole("button", { name: "Analisar e recomendar", exact: true })
    .click();
  await expect(advice.locator("#note-duplicates")).toHaveValue(
    "Medições repetidas intencionalmente.",
  );
  await expect(advice.locator("#decision-duplicates")).toHaveValue("reject");
  await advice
    .getByLabel("Tarefa para orientar as recomendações")
    .selectOption("regression");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(advice.locator("#note-duplicates")).toHaveValue(
    "Medições repetidas intencionalmente.",
  );
  await expect(
    advice.getByLabel("Tarefa para orientar as recomendações"),
  ).toHaveValue("unsupervised");
  await advice
    .getByLabel("Tarefa para orientar as recomendações")
    .selectOption("regression");
  await page
    .getByRole("button", { name: "Alterar contexto", exact: true })
    .click();
  await expect(advice.locator("#note-duplicates")).toHaveCount(0);
  await expect(
    advice.getByLabel("Tarefa para orientar as recomendações"),
  ).toHaveValue("regression");
  await page.request.delete("/api/preparations/" + (await imported.json()).id, {
    headers: { "X-ADS-Request": "1" },
  });
});
