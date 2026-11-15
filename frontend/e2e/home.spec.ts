import { expect, test } from "@playwright/test";

test("abre a aplicação e liga às três fontes reais", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Da pergunta ao dataset.",
  );
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Sem perder a origem.",
  );
  for (const name of ["OpenAIRE", "Zenodo", "re3data"]) {
    await expect(
      page
        .locator(".research-source-strip")
        .getByRole("link", { name: new RegExp(name) }),
    ).toBeVisible();
  }
  await expect(
    page
      .locator(".research-source-strip")
      .getByRole("link", { name: /Zenodo/ }),
  ).toHaveAttribute("href", "https://zenodo.org/");
  await expect(
    page.locator("#pesquisa, #colecoes, #preparacao, #repositorios"),
  ).toHaveCount(0);
  const width = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    window: innerWidth,
  }));
  expect(width.page).toBeLessThanOrEqual(width.window);
});

test("permite saltar para o conteúdo por teclado", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Saltar para o conteúdo" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#conteudo$/);
});

test("mostra a indisponibilidade quando a base de dados não está pronta", async ({
  page,
}) => {
  await page.route("**/api/ready", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"status":"unavailable","version":"0.1.0"}',
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Serviço indisponível");
});

test("a prontidão da instalação é confirmada pela API", async ({ request }) => {
  const response = await request.get("/api/ready");
  expect(response.status()).toBe(200);
  expect((await response.json()).status).toBe("ready");
});

test("permite explorar e pausar o atlas por teclado", async ({ page }) => {
  await page.goto("/");
  const atlas = page.locator(".research-atlas");
  const selector = page.getByRole("group", { name: "Explorar o percurso" });
  await selector
    .getByRole("button", { name: "Relacionar", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(atlas).toHaveAttribute("data-stage", "organise");
  await expect(page.locator("#atlas-stage-detail")).toContainText(
    "Guarde o índice da pesquisa",
  );
  const pause = page.getByRole("button", { name: "Pausar animações do atlas" });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Retomar animações do atlas" }),
  ).toBeFocused();
  const signal = page.locator(".atlas-signal").first();
  await expect(signal).toHaveCSS("animation-play-state", "paused");
  const before = await signal.evaluate(
    (el) => getComputedStyle(el).strokeDashoffset,
  );
  await page.waitForTimeout(120);
  expect(
    await signal.evaluate((el) => getComputedStyle(el).strokeDashoffset),
  ).toBe(before);
  await page.keyboard.press("Enter");
  await expect(signal).toHaveCSS("animation-play-state", "running");
  await selector.getByRole("button", { name: "Preparar", exact: true }).click();
  await page
    .locator("#atlas-stage-detail")
    .getByRole("link", { name: "Preparar dados" })
    .click();
  await expect(page).toHaveURL(/\/preparacao$/);
});

test("respeita movimento reduzido e mantém o atlas legível a 320px", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Animações desativadas/ }),
  ).toBeDisabled();
  await expect(page.locator(".atlas-signal").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  const geometry = await page.locator(".atlas-field").evaluate((field) => {
    const region = field.getBoundingClientRect();
    return [
      ...field.querySelectorAll(".atlas-source,.atlas-core,.atlas-out"),
    ].every((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.left >= region.left &&
        box.right <= region.right &&
        box.top >= region.top &&
        box.bottom <= region.bottom
      );
    });
  });
  expect(geometry).toBe(true);
});

test("a pesquisa na entrada só consulta fontes após confirmação e passa os critérios à pesquisa", async ({
  page,
}) => {
  const queries: string[] = [];
  await page.route("**/api/datasets?**", (route) => {
    queries.push(route.request().url());
    return route.fulfill({
      json: { items: [], complete: true, returned_count: 0, sources: [] },
    });
  });
  await page.goto("/");
  await page
    .getByLabel("Pesquisar datasets de ciência aberta", { exact: true })
    .fill("biodiversity");
  expect(queries).toHaveLength(0);
  await page
    .locator(".atlas-search")
    .getByRole("button", { name: "Pesquisar", exact: true })
    .click();
  await expect(page).toHaveURL(/\/pesquisa$/);
  await expect(page.getByLabel("O que procura?")).toHaveValue("biodiversity");
  await expect.poll(() => queries.length).toBe(1);
  expect(new URL(queries[0]).searchParams.get("source")).toBe("all");
  expect(new URL(queries[0]).searchParams.get("q")).toBe("biodiversity");
});
