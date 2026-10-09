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
  await page.goto("/repositorios");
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

test("voltar à lista conserva a consulta e recupera o foco no cartão", async ({
  page,
}) => {
  let queries = 0;
  await page.route("**/api/repositories?**", (route) => {
    queries++;
    return route.fulfill({
      json: {
        items: [{ id: "repo", name: "Arquivo de exemplo", doi: null }],
        total: 1,
        has_next: false,
      },
    });
  });
  await page.route("**/api/repositories/repo", (route) =>
    route.fulfill({
      json: {
        id: "repo",
        name: "Arquivo de exemplo",
        description: null,
        subjects: [],
        access: [],
        url: null,
        catalogue_url: "https://www.re3data.org/",
      },
    }),
  );
  await page.goto("/repositorios");
  await page.getByLabel("Nome do repositório").fill("Arquivo");
  await page.getByRole("button", { name: "Pesquisar repositórios" }).click();
  const card = page.getByRole("button", {
    name: "Consultar Arquivo de exemplo",
  });
  await card.click();
  await expect(
    page.getByRole("heading", { name: "Arquivo de exemplo", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Voltar aos repositórios" }).click();
  await expect(card).toBeFocused();
  await expect(page.getByLabel("Nome do repositório")).toHaveValue("Arquivo");
  expect(queries).toBe(1);
});

test("repete a consulta ao catálogo após erro sem perder o termo", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/repositories?**", (route) =>
    ++calls === 1
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { items: [], total: 0, has_next: false } }),
  );
  await page.goto("/repositorios");
  await page.getByLabel("Nome do repositório").fill("ocean");
  await page.getByRole("button", { name: "Pesquisar repositórios" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page
    .getByRole("button", { name: "Tentar novamente", exact: true })
    .click();
  await expect(
    page.getByText("Nenhum repositório encontrado com este nome."),
  ).toBeVisible();
  await expect(page.getByLabel("Nome do repositório")).toHaveValue("ocean");
});
