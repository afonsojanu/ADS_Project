import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("saved searches preserve applied criteria and a file-free index across reload and replay", async ({
  page,
}) => {
  const saved: unknown[] = [];
  const calls: string[] = [];
  const collection = {
    id: "history-study",
    name: "Estudo do oceano",
    item_count: 0,
  };
  const snapshot = {
    schema_version: 1,
    queried_at: "2026-11-04T12:00:00Z",
    criteria: {
      q: "climate",
      source: "all",
      page: 1,
      page_size: 12,
      subject: "",
      license: "",
      access: "",
      format: "",
      sort: "relevance",
    },
    complete: false,
    returned_count: 1,
    scope: "Página por fonte",
    files_downloaded: false,
    sources: [
      {
        source: "openaire",
        total: 23,
        error: null,
        cached: false,
        fetched_at: 1793793600,
      },
      {
        source: "zenodo",
        total: null,
        error: "SOURCE_TIMEOUT",
        cached: false,
        fetched_at: null,
      },
    ],
    index: [
      {
        id: "one",
        title: "Climate observations",
        doi: "10.1234/history",
        version: "v1",
        references: [
          {
            source: "openaire",
            external_id: "graph-one",
            url: "https://explore.openaire.eu/search/dataset?pid=one",
          },
        ],
      },
    ],
  };
  await page.route("**/api/collections", (r) =>
    r.fulfill({ json: [collection] }),
  );
  await page.route("**/api/collections/history-study", (r) =>
    r.fulfill({
      json: { ...collection, items: [], metadata_scope: "Metadados guardados" },
    }),
  );
  await page.route("**/api/collections/history-study/searches**", (r) => {
    if (r.request().method() === "POST") {
      expect(r.request().postDataJSON()).toEqual({
        receipt: "signed-server-receipt",
      });
      const value = {
        id: "saved-one",
        created_at: snapshot.queried_at,
        snapshot,
      };
      saved.push(value);
      return r.fulfill({ status: 201, json: value });
    }
    return r.fulfill({ json: saved });
  });
  await page.route("**/api/datasets?**", (r) => {
    calls.push(r.request().url());
    return r.fulfill({
      json: {
        history_token: "signed-server-receipt",
        items: [
          {
            id: "one",
            title: "Climate observations",
            conflicts: [],
            possible_matches: [],
            sources: [
              {
                source: "openaire",
                external_id: "graph-one",
                title: "Climate observations",
                landing_urls: [],
                distributions: [],
              },
            ],
          },
        ],
        sources: snapshot.sources,
        complete: false,
        returned_count: 1,
      },
    });
  });
  let fileRequests = 0;
  await page.route("**/files/**", (r) => {
    fileRequests++;
    return r.abort();
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByText("Climate observations", { exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("O que procura?").fill("unsent changes");
  await page
    .getByRole("button", {
      name: "Guardar pesquisa em Estudo do oceano",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Pesquisa guardada", exact: true }),
  ).toBeVisible();
  await page.goto("/colecoes");
  await page.getByRole("button", { name: "Histórico de pesquisas" }).click();
  const history = page.locator(".search-history");
  await expect(
    history.getByRole("heading", { name: "climate", exact: true }),
  ).toBeVisible();
  await expect(history).toContainText("Execução parcial");
  await history.getByText("Ver índice guardado", { exact: false }).click();
  await expect(history.getByRole("table")).toContainText("10.1234/history");
  await page.reload();
  await page.getByRole("button", { name: "Histórico de pesquisas" }).click();
  await expect(
    history.getByRole("heading", { name: "climate", exact: true }),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await history.getByRole("button", { name: "Exportar índice JSON" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe(
    "ADS_pesquisa_saved-one.json",
  );
  const scan = await new AxeBuilder({ page })
    .include(".search-history")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(scan.violations).toEqual([]);
  await history.getByRole("button", { name: "Repetir pesquisa" }).click();
  await expect(page.getByLabel("O que procura?")).toHaveValue("climate");
  await expect(
    page.getByText("Climate observations", { exact: true }).first(),
  ).toBeVisible();
  expect(calls.length).toBe(2);
  expect(new URL(calls[1]).searchParams.get("q")).toBe("climate");
  expect(fileRequests).toBe(0);
});
