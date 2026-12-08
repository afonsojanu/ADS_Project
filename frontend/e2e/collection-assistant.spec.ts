import { expect, test } from "@playwright/test";

test("assistant shows each claim beside its saved metadata field", async ({
  page,
}) => {
  const collection = {
    id: "study-one",
    name: "Estudo costeiro",
    description: "",
    item_count: 1,
  };
  const dataset = {
    id: "dataset-one",
    title: "Observações costeiras",
    description: null,
    doi: "10.1234/coast",
    version: null,
    license: "CC BY 4.0",
    access: "open",
    conflicts: [],
    possible_matches: [],
    sources: [],
  };
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [collection] }),
  );
  await page.route("**/api/collections/study-one", (route) =>
    route.fulfill({
      json: {
        ...collection,
        items: [dataset],
        item_annotations: {},
        metadata_scope: "Metadados guardados",
      },
    }),
  );
  await page.route("**/api/collections/study-one/questions", (route) =>
    route.fulfill({
      json: {
        claims: [
          {
            text: "A licença declarada é CC BY 4.0; confirme-a na origem.",
            citations: [
              {
                dataset_id: "dataset-one",
                title: "Observações costeiras",
                field: "license",
                value: "CC BY 4.0",
                presence: "present",
              },
            ],
          },
        ],
        collection_count: 1,
        considered_count: 1,
        detailed_count: 1,
        model: "local-test",
        overview: {
          total: 1,
          decisions: { candidate: 0, review: 1, excluded: 0 },
          missing: { doi: 0, license: 0, access: 0 },
          conflicts: { license: 0, access: 0 },
        },
      },
    }),
  );
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Perguntar à coleção" }).click();
  const assistant = page.locator(".collection-assistant");
  await assistant
    .getByLabel("O que pretende esclarecer?")
    .fill("Que licença tem esta referência?");
  await assistant
    .getByRole("button", { name: "Consultar metadados guardados" })
    .click();
  await expect(assistant.locator(".collection-assistant-claims")).toContainText(
    "Licença: CC BY 4.0",
  );
  await assistant
    .getByRole("button", { name: "Observações costeiras" })
    .click();
  await expect(
    page.getByRole("region", { name: "Observações costeiras" }),
  ).toBeVisible();
});
