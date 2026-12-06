import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const source = {
  source: "zenodo",
  external_id: "123",
  title: "Water observations",
  description: null,
  doi: "10.1234/water",
  access: "open",
  landing_urls: [],
  relations_supported: true,
  relations: [
    {
      identifier: "10.1234/original",
      relation: "isDerivedFrom",
      scheme: "doi",
      resource_type: "dataset",
    },
    {
      identifier: "urn:unresolved:123",
      relation: "isVersionOf",
      scheme: "urn",
      resource_type: null,
    },
    {
      identifier: "javascript:alert(1)",
      relation: "references",
      scheme: "url",
      resource_type: null,
    },
  ],
};
test("relations preserve direction and provenance while unsafe or unresolved targets stay as text", async ({
  page,
}) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 1 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 1,
        metadata_scope: "Guardado",
        items: [
          { id: "water", title: "Water observations", sources: [source] },
        ],
      },
    }),
  );
  await page.goto("/colecoes");
  await page
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha completa/ })
    .click();
  const relations = page.getByRole("region", {
    name: "Relações científicas · Zenodo",
  });
  const map = relations.locator(".relation-map");
  await expect(map.locator(".relation-map-node")).toHaveCount(3);
  await map.locator(".relation-map-node").nth(1).click();
  await expect(map.locator(".relation-map-inspector")).toContainText(
    "urn:unresolved:123",
  );
  const accessibility = await new AxeBuilder({ page })
    .include(".relation-map")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await expect(relations).toContainText(
    "Este dataset deriva do recurso apresentado.",
  );
  await expect(
    relations.getByText("Tipo declarado: isDerivedFrom"),
  ).not.toBeVisible();
  await relations
    .locator("details")
    .first()
    .getByText("Detalhes da relação")
    .click();
  await expect(relations).toContainText("Tipo declarado: isDerivedFrom");
  await expect(relations).toContainText("Fonte: Zenodo · 123");
  await expect(
    relations.locator(".relation-cards").getByRole("link"),
  ).toHaveAttribute("href", "https://doi.org/10.1234/original");
  await expect(
    relations.locator(".relation-cards").getByRole("link"),
  ).toHaveAttribute("rel", "noreferrer");
  await expect(
    relations.locator(".relation-cards").getByRole("link"),
  ).toHaveCount(1);
  await expect(relations).toContainText("urn:unresolved:123");
  await expect(relations).toContainText("não foram verificadas");
});

test("absence and unsupported relations are distinct", async ({ page }) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 1 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 1,
        metadata_scope: "Guardado",
        items: [
          {
            id: "water",
            title: "Water observations",
            sources: [
              { ...source, relations: [] },
              {
                ...source,
                source: "openaire",
                external_id: "graph",
                relations: [],
                relations_supported: false,
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto("/colecoes");
  await page
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha completa/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Relações científicas · Zenodo" }),
  ).toContainText("Sem relações declaradas");
  await expect(
    page.getByRole("region", { name: "Relações científicas · OpenAIRE" }),
  ).toContainText("Os metadados guardados não incluem relações");
  await expect(
    page.getByRole("region", { name: "Relações científicas · OpenAIRE" }),
  ).toContainText("não demonstra que o dataset não tem relações");
});

test("invalid relation metadata is not reported as absence", async ({
  page,
}) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 1 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 1,
        metadata_scope: "Guardado",
        items: [
          {
            id: "water",
            title: "Water observations",
            sources: [
              {
                ...source,
                relations: [],
                relations_warning:
                  "Algumas relações não puderam ser interpretadas; a ausência de relações não está comprovada.",
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto("/colecoes");
  await page
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha completa/ })
    .click();
  const region = page.getByRole("region", {
    name: "Relações científicas · Zenodo",
  });
  await expect(region).toContainText(
    "Não é possível concluir se existem relações",
  );
  await expect(region).not.toContainText("Sem relações declaradas");
});

test("OpenAIRE consulta a pedido, conserva direção, resultados parciais e permite repetir em inglês", async ({
  page,
}) => {
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [{ id: "study", name: "Study", item_count: 1 }] }),
  );
  await page.route("**/api/collections/study", (route) =>
    route.fulfill({
      json: {
        id: "study",
        name: "Study",
        item_count: 1,
        metadata_scope: "Guardado",
        items: [
          {
            id: "water",
            title: "Water observations",
            sources: [
              {
                ...source,
                source: "openaire",
                external_id: "graph",
                relations: [],
                relations_supported: false,
              },
            ],
          },
        ],
      },
    }),
  );
  let calls = 0;
  await page.route("**/api/relations/openaire?**", (route) => {
    calls++;
    if (calls === 2)
      return route.fulfill({ status: 503, json: { message: "Unavailable" } });
    return route.fulfill({
      json: {
        items: [
          {
            identifier: "10.1234/paper",
            scheme: "doi",
            resource_type: "publication",
            relation: "References",
            direction: "incoming",
            source_identifier: "10.1234/paper",
            target_identifier: "10.1234/water",
            title: "Original scientific title",
            providers: ["DataCite"],
          },
        ],
        complete: false,
        cached: false,
        attribution: "OpenAIRE ScholeXplorer · CC-BY",
        warnings: [
          "Apenas a primeira página de relações foi consultada; podem existir outras ligações ou registos inválidos.",
        ],
        directions: [
          { direction: "incoming", total: 20, returned: 1, error: null },
          { direction: "outgoing", total: 0, returned: 0, error: null },
        ],
      },
    });
  });
  await page.goto("/colecoes");
  await page
    .locator("#colecoes")
    .getByRole("button", { name: /Ver ficha completa/ })
    .click();
  const region = page.getByRole("region", {
    name: /(?:Relações científicas|Scientific relationships) · OpenAIRE/,
  });
  expect(calls).toBe(0);
  await region
    .getByRole("button", {
      name: "Consultar relações no OpenAIRE",
      exact: true,
    })
    .click();
  await expect(region).toContainText("Direção: 10.1234/paper → 10.1234/water");
  await expect(region).toContainText("Recurso de origem: 10.1234/paper");
  await expect(region).toContainText("1 apresentadas de 20 indexadas");
  await expect(region).toContainText("Consulta parcial");
  await expect(region).toContainText("Fonte: OpenAIRE ScholeXplorer");
  await expect(region).not.toContainText("Fonte: OpenAIRE · graph");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(region).toContainText(
    "Direction: 10.1234/paper → 10.1234/water",
  );
  await expect(region).toContainText("Original scientific title");
  await region
    .getByRole("button", { name: "Look up again in OpenAIRE" })
    .click();
  await expect(region.getByRole("alert")).toContainText(
    "Could not retrieve relationships",
  );
  await expect(region).toContainText("Original scientific title");
  await region
    .getByRole("button", { name: "Look up again in OpenAIRE" })
    .click();
  await expect(region.getByRole("alert")).toHaveCount(0);
  expect(calls).toBe(3);
});
