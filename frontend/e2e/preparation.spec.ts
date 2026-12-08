import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
const csv = "id,value,label\n1,2,A\n2,,B\n1,2,A\n";

test("ficheiro acima do limite oferece preparação local sem enviar dados", async ({
  page,
}) => {
  let uploaded = false;
  await page.route("**/api/preparations?**", (route) => {
    uploaded = true;
    return route.abort();
  });
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "grande.csv",
    mimeType: "text/csv",
    buffer: Buffer.alloc(21 * 1024 * 1024, 97),
  });
  await expect(
    section.getByText(/Este ficheiro excede o limite de importação/),
  ).toBeVisible();
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await expect(
    section.getByRole("button", { name: "Importar e apresentar perfil" }),
  ).toBeDisabled();
  await expect(
    section.getByRole("link", {
      name: "Descarregar ferramenta local para ficheiros grandes",
    }),
  ).toHaveAttribute("href", "/tools/prepare_large.py");
  expect(uploaded).toBe(false);
});

test("imports TSV with tabulation selected automatically", async ({ page }) => {
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "amostra.tsv",
    mimeType: "text/tab-separated-values",
    buffer: Buffer.from("id\tvalor\n1\t2\n3\t4\n"),
  });
  await expect(section.getByLabel("Separador do ficheiro")).toHaveValue("tab");
  await expect(section.getByLabel("Separador do ficheiro")).toBeDisabled();
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(
    section.getByRole("heading", { name: "Perfil de amostra.tsv" }),
  ).toBeVisible();
  await expect(section).toContainText("2 linhas · 2 colunas");
});

test("selects a saved CSV from the preparation page and requires rights confirmation", async ({
  page,
}) => {
  await page.route("**/api/collections/preparable?offset=0", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            collection_id: "00000000-0000-0000-0000-000000000001",
            collection_name: "Estudo de clima",
            dataset_id: "00000000-0000-0000-0000-000000000002",
            title: "Série de temperaturas",
            record_id: "12345",
            filename: "temperaturas.csv",
            license: "CC BY 4.0",
            size_bytes: 4096,
          },
        ],
        has_more: false,
      },
    }),
  );
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByRole("button", { name: "Selecionar ficheiro" }).click();
  await expect(section).toContainText(
    "Série de temperaturas · temperaturas.csv",
  );
  await expect(
    section.getByRole("button", { name: "Iniciar importação do Zenodo" }),
  ).toBeDisabled();
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await expect(
    section.getByRole("button", { name: "Iniciar importação do Zenodo" }),
  ).toBeEnabled();
});

test("imports CSV, presents its profile and preserves the original privately across reload", async ({
  page,
  browser,
}) => {
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "observacoes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(
    section.getByRole("button", { name: "Importar e apresentar perfil" }),
  ).toBeDisabled();
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(
    section.getByRole("heading", {
      name: "Perfil de observacoes.csv",
      exact: true,
    }),
  ).toBeVisible();
  await expect(section).toContainText(
    "3 linhas · 3 colunas · 1 linhas duplicadas",
  );
  await expect(
    section
      .getByRole("region", { name: "Perfil das colunas" })
      .getByRole("row", { name: /^value/ })
      .getByRole("cell")
      .nth(0),
  ).toHaveText("Inteiro inferido");
  const pending = page.waitForEvent("download");
  await section
    .getByRole("link", { name: "Descarregar original preservado" })
    .click();
  const download = await pending;
  expect(await readFile((await download.path())!, "utf-8")).toBe(csv);
  await page.reload();
  await expect(
    section.getByRole("heading", {
      name: "Perfil de observacoes.csv",
      exact: true,
    }),
  ).toBeVisible();
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(new URL("/preparacao", page.url()).href);
  await expect(otherPage.locator("#preparacao .profile-result")).toHaveCount(0);
  await other.close();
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
  await expect(section.locator(".profile-result")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("rejects empty CSV with a useful message and allows a corrected import", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "vazio.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(""),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(section.getByRole("alert")).toContainText("vazio");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "corrigido.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(
    section.getByRole("heading", {
      name: "Perfil de corrigido.csv",
      exact: true,
    }),
  ).toBeVisible();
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
  await expect(section.locator(".profile-result")).toHaveCount(0);
});

test("removes displayed samples and download actions at the preparation deadline", async ({
  page,
}) => {
  await page.route("**/api/preparations?**", async (route) => {
    const response = await route.fetch();
    const value = await response.json();
    value.expires_at = new Date(Date.now() + 3000).toISOString();
    await route.fulfill({ response, json: value });
  });
  await page.goto("/preparacao");
  const section = page.locator("#preparacao");
  await section.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "prazo.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await section.getByRole("checkbox", { name: /Li as condições/ }).check();
  await section
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(
    section.getByRole("link", { name: "Descarregar original preservado" }),
  ).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Descarregar original preservado" }),
  ).toHaveCount(0, { timeout: 10000 });
  await expect(
    section.locator("section[aria-labelledby='cleaning-title']"),
  ).toHaveCount(0);
  await expect(section).toContainText("expir");
});

test("a etapa destacada acompanha a ligação para documentar", async ({
  page,
}) => {
  await page.goto("/preparacao");
  await page.getByLabel("CSV ou TSV local", { exact: true }).setInputFiles({
    name: "etapas.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByRole("checkbox", { name: /Li as condições/ }).check();
  await page
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Perfil de etapas.csv", exact: true }),
  ).toBeVisible();
  const documentar = page
    .getByRole("navigation", { name: "Etapas da preparação" })
    .getByRole("link", { name: /Documentar/ });
  await documentar.click();
  await expect(page).toHaveURL(/#anotacao$/);
  await expect(
    page.getByRole("heading", { name: "Documentar o dataset", exact: true }),
  ).toBeVisible();
});
