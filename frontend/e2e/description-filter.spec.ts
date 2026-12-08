import { expect, test } from "@playwright/test";

const source = (id: string) => ({
  source: "zenodo",
  external_id: id,
  title: id,
  description: null,
  doi: null,
  access: "open",
  landing_urls: [`https://zenodo.org/records/${id}`],
});
const item = (id: string, title: string, description: string | null) => ({
  id,
  title,
  description,
  doi: null,
  version: null,
  license: null,
  access: "open",
  conflicts: [],
  possible_matches: [],
  sources: [source(id)],
});

test("refina descrições nesta página e mostra o trecho nas duas vistas", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/datasets?**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      json: {
        items: [
          item(
            "one",
            "Séries climáticas",
            "Medições de temperatura em Portugal com satélite.",
          ),
          item("two", "Biodiversidade", "Inventário de espécies costeiras."),
          item("three", "Sem descrição", null),
        ],
        complete: true,
        returned_count: 3,
        sources: [
          {
            source: "zenodo",
            total: 3,
            total_relation: "eq",
            has_next: false,
            cached: false,
            error: null,
          },
        ],
      },
    });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("dados");
  await page.getByLabel("Resultados por fonte e página").selectOption("24");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await expect(
    page.getByRole("heading", { name: "Procurar nas descrições" }),
  ).toBeVisible();
  await page.getByLabel("Texto na descrição").fill("temper satélite");
  await expect(page.locator(".description-filter-count")).toHaveText("1 / 3");
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.locator(".results-list .dataset-card")).toHaveCount(1);
  await expect(page.locator(".results-list mark")).toHaveCount(2);
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await expect(page.locator(".results-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".results-table mark")).toHaveCount(2);
  await page.getByLabel("Texto na descrição").fill("temper espécies");
  await expect(page.locator(".description-filter-count")).toHaveText("0 / 3");
  await page.getByLabel("Qualquer expressão").check();
  await expect(page.locator(".description-filter-count")).toHaveText("2 / 3");
  expect(new URL(requests.at(-1)!).searchParams.get("page_size")).toBe("24");
  expect(requests).toHaveLength(1);
});

test("guarda a seleção local no histórico e repõe o filtro ao repetir", async ({
  page,
}) => {
  const collection = { id: "study", name: "Estudo", item_count: 0 };
  let saved: unknown[] = [];
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [collection] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: { ...collection, items: [], metadata_scope: "Metadados guardados" },
    }),
  );
  await page.route("**/api/collections/study/searches**", (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      expect(body.refinement).toEqual({
        query: "clima",
        mode: "all",
        visible_ids: ["one"],
      });
      const value = {
        id: "saved-one",
        created_at: "2026-12-08T12:00:00Z",
        snapshot: {
          queried_at: "2026-12-08T12:00:00Z",
          criteria: {
            q: "dados",
            source: "all",
            page: 1,
            page_size: 12,
            subject: "",
            license: "",
            access: "",
            format: "",
            sort: "relevance",
          },
          complete: true,
          returned_count: 2,
          scope: "page",
          sources: [],
          index: [
            {
              id: "one",
              title: "Clima",
              doi: null,
              version: null,
              references: [],
            },
            {
              id: "two",
              title: "Solos",
              doi: null,
              version: null,
              references: [],
            },
          ],
          refinement: body.refinement,
        },
      };
      saved = [value];
      return route.fulfill({ status: 201, json: value });
    }
    return route.fulfill({ json: saved });
  });
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        history_token: "signed-server-receipt",
        items: [
          item("one", "Clima", "Dados do clima em Portugal"),
          item("two", "Solos", "Dados de solos"),
        ],
        complete: true,
        returned_count: 2,
        sources: [],
      },
    }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("dados");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByLabel("Texto na descrição").fill("clima");
  await page
    .getByRole("button", { name: "Guardar pesquisa em Estudo" })
    .click();
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Histórico de pesquisas" }).click();
  await expect(page.locator(".history-refinement")).toContainText("1 / 2");
  await expect(page.locator(".history-refinement")).toContainText("Clima");
  await page.getByRole("button", { name: "Repetir pesquisa" }).click();
  await expect(page.getByLabel("Texto na descrição")).toHaveValue("clima");
});
