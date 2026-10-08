import { expect, test } from "@playwright/test";

test("abre a aplicação e liga às três fontes reais", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Bons modelos",
  );
  for (const name of ["OpenAIRE", "Zenodo", "re3data"]) {
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  const zenodo = page.getByRole("link", { name: /Visitar a fonte.*Zenodo/ });
  await expect(zenodo).toHaveAttribute("href", "https://zenodo.org/");
  await expect(
    page.getByText("Em desenvolvimento", { exact: true }),
  ).toBeVisible();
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
