import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("exports a compressed collection and restores it through the interface", async ({
  page,
}) => {
  await page.goto("/colecoes");
  const section = page.locator("#colecoes");
  await section
    .getByLabel("Nome da nova coleção", { exact: true })
    .fill("Estudo transportável");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(section.locator(".action-feedback")).toHaveText(
    "Coleção criada.",
  );
  const pending = page.waitForEvent("download");
  await section.getByRole("button", { name: "Exportar coleção" }).click();
  const downloaded = await pending;
  expect(downloaded.suggestedFilename()).toBe("ads-colecao.json.gz");
  await section.getByLabel("Importar arquivo JSON ou GZIP").setInputFiles({
    name: downloaded.suggestedFilename(),
    mimeType: "application/gzip",
    buffer: await readFile((await downloaded.path())!),
  });
  await expect(section).toContainText(
    "Coleção importada. Confirme os metadados",
  );
  await expect(section.locator(".collection-tile")).toHaveCount(2);
});
