import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("validates and downloads a prepared private bundle", async ({ page }) => {
  await page.goto("/preparacao");
  const headers = { "X-ADS-Request": "1" };
  const original =
    "x,y\n" + Array.from({ length: 30 }, (_, i) => `${i},${i * 2}`).join("\n");
  const imported = await page.request.post(
    "/api/preparations?name=exportacao.csv&rights_confirmed=true",
    { headers, data: original },
  );
  const value = await imported.json(),
    path = `/api/preparations/${value.id}`;
  const plan = { columns: ["x", "y"] },
    preview = await (
      await page.request.post(path + "/cleaning/preview", {
        headers,
        data: plan,
      })
    ).json();
  await page.request.post(path + "/cleaning/confirm", {
    headers,
    data: {
      plan,
      expected_sha256: preview.report.result_sha256,
      expected_revision: 0,
    },
  });
  await page.request.post(path + "/split", {
    headers,
    data: { target: "y", expected_cleaning_revision: 1 },
  });
  const annotation = {
    title: "Observações",
    task: "regression",
    target: "y",
    purpose: "Estudar medições",
    author: "Grupo ADS",
    limitations: "Amostra pequena",
    biases: "Cobertura limitada",
    fields: [
      { name: "x", meaning: "Entrada", datatype: "integer", role: "feature" },
      { name: "y", meaning: "Alvo", datatype: "integer", role: "target" },
    ],
    labels: {},
  };
  await page.request.put(path + "/annotations", {
    headers,
    data: { expected_version: 0, content: annotation },
  });
  await page.reload();
  const section = page.locator("section[aria-labelledby='export-title']");
  const pending = page.waitForEvent("download");
  await section
    .getByRole("button", { name: "Validar e descarregar pacote ZIP" })
    .click();
  const download = await pending;
  const data = await readFile((await download.path())!);
  expect(data.subarray(0, 2).toString()).toBe("PK");
  expect(download.suggestedFilename()).toBe("ADS_dataset_preparado.zip");
  await expect(section).toContainText("Pacote validado e descarregado.");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(section).toContainText("Package validated and downloaded.");
  await page.getByRole("button", { name: "Português", exact: true }).click();
  await expect(section).toContainText("Pacote validado e descarregado.");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator(".preparation-overview")).toContainText(
    "Descarregado nesta visita",
  );
  const revised = await page.request.post(path + "/split", {
    headers,
    data: {
      target: "y",
      expected_cleaning_revision: 1,
      expected_split_revision: 1,
    },
  });
  expect(revised.ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".preparation-overview")).toContainText(
    "Rever anotação",
  );
  await expect(page.locator(".preparation-overview")).not.toContainText(
    "Pronto a validar",
  );
  await page.request.put(path + "/annotations", {
    headers,
    data: { expected_version: 1, content: annotation },
  });
  await page.reload();
  await expect(page.locator(".preparation-overview")).toContainText(
    "Pronto a validar",
  );
  await page.request.delete(path, { headers });
});
