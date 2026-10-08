import { expect, test } from "@playwright/test";

test("pesquisa o catálogo e consulta a ficha com metadados ausentes", async ({
  page,
}) => {
  await page.route("**/api/repositories?**", (route) =>
    route.fulfill({
      json: {
        items: [{ id: "r3d100010468", name: "Zenodo", doi: null }],
        total: 1,
        has_next: false,
      },
    }),
  );
  await page.route("**/api/repositories/r3d100010468", (route) =>
    route.fulfill({
      json: {
        id: "r3d100010468",
        name: "Zenodo",
        doi: null,
        url: "https://zenodo.org/",
        description: null,
        subjects: [],
        access: [],
        catalogue_url: "https://www.re3data.org/repository/r3d100010468",
      },
    }),
  );
  await page.goto("/#repositorios");
  await page.getByLabel("Nome do repositório").fill("Zenodo");
  await page.getByRole("button", { name: "Pesquisar repositórios" }).click();
  await page.getByRole("button", { name: "Consultar Zenodo" }).click();
  await expect(page.getByText("Descrição não disponibilizada.")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Visitar Zenodo" }),
  ).toHaveAttribute("href", "https://zenodo.org/");
  await page.getByRole("button", { name: "Voltar aos repositórios" }).click();
  await expect(
    page.getByText("1 repositórios encontrados", { exact: false }),
  ).toBeVisible();
});
