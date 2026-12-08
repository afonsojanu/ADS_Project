import { expect, test } from "@playwright/test";

test("collections persist across reload and remain private to the browser session", async ({
  page,
  browser,
}) => {
  await page.goto("/colecoes");
  const section = page.locator("#colecoes");
  await section
    .getByLabel("Nome da nova coleção", { exact: true })
    .fill("Estudo de clima");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(section.locator(".action-feedback")).toHaveText(
    "Coleção criada.",
  );
  await page.reload();
  await expect(
    section.getByLabel("Nome da coleção", { exact: true }),
  ).toHaveValue("Estudo de clima");
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(new URL("/colecoes", page.url()).href);
  await expect(otherPage.locator("#colecoes")).toContainText(
    "A sua biblioteca começa aqui",
  );
  await other.close();
  await section
    .getByLabel("Nome da coleção", { exact: true })
    .fill("Estudo revisto");
  await section
    .getByLabel("Descrição do estudo", { exact: true })
    .fill("Revisão de dados de clima para investigação.");
  await section
    .getByRole("button", { name: "Guardar dados do dossiê", exact: true })
    .click();
  await expect(section.locator(".action-feedback")).toHaveText(
    "Dados do dossiê atualizados.",
  );
  await expect(section).toContainText(
    "Revisão de dados de clima para investigação.",
  );
  await section
    .getByRole("button", { name: "Eliminar coleção", exact: true })
    .click();
  await section.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(
    section.getByLabel("Nome da coleção", { exact: true }),
  ).toHaveValue("Estudo revisto");
  await section
    .getByRole("button", { name: "Eliminar coleção", exact: true })
    .click();
  await section
    .getByRole("button", { name: "Confirmar eliminação", exact: true })
    .click();
  await expect(section).toContainText("A sua biblioteca começa aqui");
});

test("failed collection creation preserves the entered name and permits retry", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/api/collections", async (route) => {
    if (route.request().method() === "POST" && fail) {
      fail = false;
      await route.fulfill({
        status: 503,
        json: { message: "Serviço temporariamente indisponível." },
      });
    } else await route.continue();
  });
  await page.goto("/colecoes");
  const section = page.locator("#colecoes");
  await section
    .getByLabel("Nome da nova coleção", { exact: true })
    .fill("Não perder este nome");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(section.getByRole("alert")).toContainText(
    "Serviço temporariamente indisponível.",
  );
  await expect(
    section.getByLabel("Nome da nova coleção", { exact: true }),
  ).toHaveValue("Não perder este nome");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(section.locator(".action-feedback")).toHaveText(
    "Coleção criada.",
  );
  await section
    .getByRole("button", { name: "Eliminar coleção", exact: true })
    .click();
  await section
    .getByRole("button", { name: "Confirmar eliminação", exact: true })
    .click();
  await expect(section).toContainText("A sua biblioteca começa aqui");
});

test("a delayed initial list cannot overwrite a newly created collection", async ({
  page,
}) => {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  let first = true;
  await page.route("**/api/collections", async (route) => {
    if (route.request().method() === "GET" && first) {
      first = false;
      await ready;
      await route.fulfill({ status: 200, json: [] });
    } else await route.continue();
  });
  await page.goto("/colecoes", { waitUntil: "domcontentloaded" });
  const section = page.locator("#colecoes");
  await section
    .getByLabel("Nome da nova coleção", { exact: true })
    .fill("Seleção preservada");
  await section
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(section.locator(".action-feedback")).toHaveText(
    "Coleção criada.",
  );
  const delivered = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/collections") && r.request().method() === "GET",
  );
  release();
  await delivered;
  await expect(
    section.getByLabel("Nome da coleção", { exact: true }),
  ).toHaveValue("Seleção preservada");
  await section
    .getByRole("button", { name: "Eliminar coleção", exact: true })
    .click();
  await section
    .getByRole("button", { name: "Confirmar eliminação", exact: true })
    .click();
  await expect(section).toContainText("A sua biblioteca começa aqui");
});
