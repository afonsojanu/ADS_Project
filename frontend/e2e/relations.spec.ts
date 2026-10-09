import { expect, test } from "@playwright/test";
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
    .getByRole("button", { name: /Ver ficha guardada/ })
    .click();
  const relations = page.getByRole("region", {
    name: "Relações científicas · Zenodo",
  });
  await expect(relations).toContainText("Deriva de");
  await expect(relations).toContainText("Tipo declarado: isDerivedFrom");
  await expect(relations).toContainText("Fonte: Zenodo · 123");
  await expect(relations.getByRole("link")).toHaveAttribute(
    "href",
    "https://doi.org/10.1234/original",
  );
  await expect(relations.getByRole("link")).toHaveAttribute(
    "rel",
    "noreferrer",
  );
  await expect(relations.getByRole("link")).toHaveCount(1);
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
    .getByRole("button", { name: /Ver ficha guardada/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Relações científicas · Zenodo" }),
  ).toContainText("Sem relações declaradas");
  await expect(
    page.getByRole("region", { name: "Relações científicas · OpenAIRE" }),
  ).toContainText("não disponibiliza relações entre recursos");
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
    .getByRole("button", { name: /Ver ficha guardada/ })
    .click();
  const region = page.getByRole("region", {
    name: "Relações científicas · Zenodo",
  });
  await expect(region).toContainText(
    "Não é possível concluir se existem relações",
  );
  await expect(region).not.toContainText("Sem relações declaradas");
});
