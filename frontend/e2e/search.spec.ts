import { expect, test } from "@playwright/test";

const dataset = {
  id: "dataset1",
  title: "Climate observations",
  description: "<p>Monthly <strong>measurements</strong></p>",
  doi: "10.1234/climate",
  version: "v1",
  license: null,
  access: "open",
  conflicts: [],
  possible_matches: [],
  sources: [
    {
      source: "zenodo",
      external_id: "123",
      title: "Climate observations",
      description: null,
      doi: "10.1234/climate",
      access: "open",
      landing_urls: ["https://zenodo.org/records/123"],
    },
  ],
};
const payload = {
  items: [dataset],
  complete: false,
  returned_count: 1,
  sources: [
    {
      source: "openaire",
      total: null,
      error: "SOURCE_TIMEOUT",
      has_next: false,
    },
    {
      source: "zenodo",
      total: 40,
      total_relation: "eq",
      cached: false,
      error: null,
      has_next: true,
    },
  ],
};

test("índice unificado reúne DOI encontrado noutra página sem confundir títulos iguais", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) => {
    const currentPage = Number(
      new URL(route.request().url()).searchParams.get("page"),
    );
    const items =
      currentPage === 1
        ? [dataset]
        : [
            {
              ...dataset,
              sources: [
                {
                  ...dataset.sources[0],
                  source: "openaire",
                  external_id: "other-source",
                },
              ],
            },
            {
              ...dataset,
              id: "different-doi",
              doi: "10.1234/another",
              sources: [
                {
                  ...dataset.sources[0],
                  external_id: "another-record",
                  doi: "10.1234/another",
                },
              ],
            },
          ];
    return route.fulfill({
      json: {
        ...payload,
        items,
        returned_count: items.length,
        complete: true,
        sources: payload.sources.map((source) => ({
          ...source,
          error: null,
          has_next: currentPage === 1,
        })),
      },
    });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: "Resultados seguintes" }).click();
  await expect(
    page.getByText(/Datasets distintos: 2 · Páginas carregadas: 2/),
  ).toBeVisible();
  await expect(page.getByText(/Reuniões por identificador: 1/)).toBeVisible();
  await expect(
    page.getByText(/títulos iguais sem identidade confirmada/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Resultados em tabela" }).getByRole("row"),
  ).toHaveCount(3);
  await page.getByRole("button", { name: "Resultados anteriores" }).click();
  await expect(
    page.getByRole("region", { name: "Resultados em tabela" }).getByRole("row"),
  ).toHaveCount(3);
  await page.getByRole("button", { name: "Página atual" }).click();
  await expect(
    page.getByRole("region", { name: "Resultados em tabela" }).getByRole("row"),
  ).toHaveCount(2);
});

test("pesquisa parcial conserva resultados, origem e critérios na paginação", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/datasets?**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({ json: payload });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Climate observations" }),
  ).toBeVisible();
  await expect(
    page.getByText("Pesquisa parcial. Uma das fontes não respondeu."),
  ).toBeVisible();
  await expect(page.getByText("Monthly measurements")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Consultar origem.*Zenodo/ }),
  ).toHaveAttribute("href", "https://zenodo.org/records/123");
  await page.getByRole("button", { name: "Resultados seguintes" }).click();
  await expect(
    page.getByText("1 datasets nesta página · página 2"),
  ).toBeVisible();
  expect(new URL(requests.at(-1)!).searchParams.get("q")).toBe("climate");
  expect(new URL(requests.at(-1)!).searchParams.get("page")).toBe("2");
});

test("consulta antiga mostra a origem, a data e o aviso sem ocultar o índice", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        ...payload,
        sources: [
          {
            source: "zenodo",
            total: 40,
            total_relation: "eq",
            cached: true,
            stale: true,
            fetched_at: 1700000000,
            error: "SOURCE_TIMEOUT",
            has_next: false,
          },
        ],
      },
    }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Climate observations" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Consulta de .*40 registos indicados pela fonte/),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Pesquisa parcial. Alguns resultados são de uma consulta anterior.",
    ),
  ).toBeVisible();
});

test("distingue indisponibilidade de ausência de resultados e permite tentar novamente", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/datasets?**", (route) => {
    calls++;
    return calls === 1
      ? route.fulfill({
          status: 503,
          json: { code: "ALL_SOURCES_UNAVAILABLE" },
        })
      : route.fulfill({
          json: {
            ...payload,
            items: [],
            complete: true,
            returned_count: 0,
            sources: [{ ...payload.sources[1], has_next: false }],
          },
        });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("nothing");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await expect(page.getByRole("alert")).toContainText("indisponíveis");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByText(/Não foram encontrados datasets nesta página/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resultados seguintes" }),
  ).toBeDisabled();
});

test("filtros são enviados à fonte e mantidos ao mudar de página", async ({
  page,
}) => {
  const urls: string[] = [];
  await page.route("**/api/datasets?**", (route) => {
    urls.push(route.request().url());
    return route.fulfill({ json: payload });
  });
  await page.goto("/pesquisa");
  await page.getByText(/Refinar a pesquisa ·/).click();
  await expect(page.getByLabel("Formato de ficheiro (Zenodo)")).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("zenodo");
  await page.getByLabel("Formato de ficheiro (Zenodo)").selectOption("csv");
  await page
    .getByLabel("Licença específica (Zenodo)")
    .selectOption("cc-by-4.0");
  await page
    .getByRole("combobox", { name: "Acesso", exact: true })
    .selectOption("open");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await expect(page.getByText(/Critérios aplicados: Zenodo/)).toContainText(
    "formato: csv",
  );
  await page.getByRole("button", { name: "Resultados seguintes" }).click();
  await expect(
    page.getByText("1 datasets nesta página · página 2"),
  ).toBeVisible();
  const params = new URL(urls.at(-1)!).searchParams;
  expect(params.get("format")).toBe("csv");
  expect(params.get("license")).toBe("cc-by-4.0");
  expect(params.get("access")).toBe("open");
  expect(params.get("page")).toBe("2");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByLabel("Formato de ficheiro (Zenodo)")).toHaveValue("");
});

test("ficha conserva origem, bloqueia links perigosos e recupera foco", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({ json: payload }),
  );
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({
      json: {
        ...dataset.sources[0],
        version: "v1",
        license: null,
        authors: ["Research team"],
        subjects: ["Climate"],
        description: "<p>Monthly observations</p>",
        landing_urls: ["javascript:alert(1)", "https://zenodo.org/records/123"],
        distributions: [
          {
            name: "restricted.csv",
            access: "restricted",
            download_url: "https://zenodo.org/private",
            size_bytes: 100,
          },
        ],
      },
    }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  await expect(page.getByText("Research team")).toBeVisible();
  await expect(page.getByText("restricted.csv", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Sem ligação pública de ficheiro disponibilizada."),
  ).toBeVisible();
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Voltar aos resultados" }).click();
  await expect(page.getByRole("button", { name: /Ver ficha/ })).toBeFocused();
});

test("falha na atualização da ficha conserva metadados da pesquisa", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({ json: payload }),
  );
  await page.route("**/api/sources/zenodo/datasets/123", (route) =>
    route.fulfill({ status: 503, json: { code: "SOURCE_UNAVAILABLE" } }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  await expect(
    page.getByText(
      /Nessas fontes são apresentados os metadados obtidos na pesquisa/,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Abrir registo original/ }),
  ).toBeVisible();
});

test("mostra dimensões por fonte e avisa sobre critérios por aplicar", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({
      json: {
        ...payload,
        items: [
          {
            ...dataset,
            sources: [
              {
                ...dataset.sources[0],
                distributions: [
                  { name: "observacoes.csv", size_bytes: 1048576 },
                ],
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page
      .getByRole("article")
      .getByText("CSV (nome do ficheiro)", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Zenodo: 1 ficheiro(s) · 1 MiB", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("O que procura?").fill("biodiversity");
  await expect(page.getByText(/Alterou os critérios/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Resultados para “climate”" }),
  ).toBeVisible();
});

test("cria a coleção e guarda o resultado sem sair da pesquisa", async ({
  page,
}) => {
  let created = false,
    saves = 0;
  const collection = {
    id: "journey-collection",
    name: "Estudo",
    item_count: 0,
  };
  await page.route("**/api/collections", (route) => {
    if (route.request().method() === "POST") {
      created = true;
      return route.fulfill({ json: collection });
    }
    return route.fulfill({ json: created ? [collection] : [] });
  });
  await page.route("**/api/collections/journey-collection", (route) =>
    route.fulfill({
      json: { ...collection, items: [], metadata_scope: "Metadados guardados" },
    }),
  );
  await page.route("**/api/collections/journey-collection/items", (route) => {
    saves++;
    return route.fulfill({
      json: {
        ...collection,
        item_count: 1,
        items: [dataset],
        metadata_scope: "Metadados guardados",
      },
    });
  });
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({ json: payload }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page
    .getByRole("button", { name: "Criar coleção e guardar referência" })
    .click();
  await page.getByLabel("Nome da nova coleção", { exact: true }).fill("Estudo");
  expect(saves).toBe(0);
  await page
    .getByRole("button", { name: "Criar e guardar", exact: true })
    .click();
  await expect(page.locator(".action-feedback")).toHaveText(
    "Coleção criada e referência guardada.",
  );
  await expect(page).toHaveURL(/\/pesquisa/);
  expect(saves).toBe(1);
});

test("a ficha mostra o snapshot enquanto atualiza e mantém detalhes técnicos recolhidos", async ({
  page,
}) => {
  await page.route("**/api/datasets?**", (route) =>
    route.fulfill({ json: payload }),
  );
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/sources/zenodo/datasets/123", async (route) => {
    await gate;
    await route.fulfill({
      json: { ...dataset.sources[0], authors: ["Updated team"] },
    });
  });
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: /Ver ficha/ }).click();
  const detail = page.locator(".dataset-detail");
  await expect(
    detail.getByText(/Pode consultar os metadados disponíveis/),
  ).toBeVisible();
  await expect(
    detail.getByRole("link", { name: /Abrir registo original/ }),
  ).toBeVisible();
  await expect(detail.locator(".dossier-identifiers")).not.toHaveAttribute(
    "open",
    "",
  );
  release();
  await expect(detail.getByText("Updated team")).toBeVisible();
  await expect(
    detail.getByText(/Pode consultar os metadados disponíveis/),
  ).toHaveCount(0);
});

test("reload starts a fresh search without restoring results or issuing a query", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/datasets?**", (route) => {
    requests++;
    return route.fulfill({ json: payload });
  });
  await page.goto("/pesquisa");
  await expect(page.locator("form.search-form")).toHaveAttribute(
    "autocomplete",
    "off",
  );
  await page.getByLabel("O que procura?").fill("climate");
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Climate observations" }),
  ).toBeVisible();
  expect(requests).toBe(1);
  await page.reload();
  await expect(page.getByLabel("O que procura?")).toHaveValue("");
  await expect(page.locator("#dataset-source")).toHaveValue("all");
  await expect(page.locator(".dataset-card")).toHaveCount(0);
  expect(requests).toBe(1);
});

test("failed replacement search preserves previous criteria and explains each failed source", async ({
  page,
}) => {
  let fail = false;
  await page.route("**/api/datasets?**", (route) =>
    fail
      ? route.fulfill({
          status: 503,
          json: {
            sources: [
              { source: "zenodo", error: "SOURCE_TIMEOUT" },
              { source: "openaire", error: "SOURCE_UNAVAILABLE" },
            ],
          },
        })
      : route.fulfill({ json: payload }),
  );
  await page.goto("/pesquisa");
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Climate observations" }),
  ).toBeVisible();
  fail = true;
  await page.getByLabel("O que procura?").fill("biodiversity");
  await page
    .getByRole("button", { name: "Pesquisar datasets", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "A fonte excedeu o tempo de resposta.",
  );
  await expect(
    page.getByRole("heading", { name: "Resultados para “climate”" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Climate observations" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Continuam visíveis os resultados da última pesquisa/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resultados seguintes" }),
  ).toBeDisabled();
  fail = false;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Resultados para “biodiversity”" }),
  ).toBeVisible();
});
