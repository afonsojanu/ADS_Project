import { expect, test } from "@playwright/test";

test("abre a aplicação e liga às três fontes reais", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Da descoberta aos dados preparados.",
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

test("permite pausar e retomar o movimento do mapa por teclado", async ({
  page,
}) => {
  await page.goto("/");
  const pause = page.getByRole("button", { name: "Pausar animações do mapa" });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Retomar animações do mapa" }),
  ).toBeFocused();
  const flow = page.locator(".map-node").first();
  await expect(flow).toHaveCSS("animation-play-state", "paused");
  const globe = page.locator(".map-globe");
  const frozen = await globe.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  );
  await page.waitForTimeout(120);
  expect(
    await globe.evaluate((element) =>
      (element as HTMLCanvasElement).toDataURL(),
    ),
  ).toBe(frozen);
  await page.keyboard.press("Enter");
  await expect(flow).toHaveCSS("animation-play-state", "running");
  await expect
    .poll(() =>
      globe.evaluate((element) => (element as HTMLCanvasElement).toDataURL()),
    )
    .not.toBe(frozen);
  await page
    .locator(".dataset-map")
    .getByRole("link", { name: /^Preparar/ })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/preparacao$/);
});

test("respeita movimento reduzido e mantém o mapa dentro do ecrã pequeno", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Animações desativadas/ }),
  ).toBeDisabled();
  await expect(page.locator(".map-node").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  const geometry = await page.evaluate(() => {
    const stage = document.querySelector(".map-stage")!.getBoundingClientRect();
    const card = document
      .querySelector(".map-dataset")!
      .getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      clipped: card.bottom > stage.bottom,
    };
  });
  expect(geometry).toEqual({ overflow: false, clipped: false });
});
