import { test, expect } from "@playwright/test";
test("saves reproducible partitions and recovers their configuration", async ({
  page,
}) => {
  await page.goto("/preparacao");
  const headers = { "X-ADS-Request": "1" };
  const imported = await page.request.post(
    "/api/preparations?name=divisao.csv&rights_confirmed=true",
    {
      headers,
      data:
        "x,y\n" +
        Array.from({ length: 30 }, (_, i) => `${i},${i * 2}`).join("\n"),
    },
  );
  const value = await imported.json(),
    path = `/api/preparations/${value.id}`;
  const plan = { columns: ["x", "y"] };
  const preview = await (
    await page.request.post(path + "/cleaning/preview", { headers, data: plan })
  ).json();
  await page.request.post(path + "/cleaning/confirm", {
    headers,
    data: {
      plan,
      expected_sha256: preview.report.result_sha256,
      expected_revision: preview.revision,
    },
  });
  await page.reload();
  const split = page.locator("section[aria-labelledby='split-title']");
  await split.getByLabel("Coluna alvo", { exact: true }).selectOption("y");
  await split
    .getByRole("button", { name: "Dividir e guardar partições" })
    .click();
  await expect(split).toHaveCount(1);
  await expect(split).toContainText("train: 21 linhas");
  await expect(split).toContainText("validation: 4 linhas");
  await expect(split).toContainText("test: 5 linhas");
  await page.reload();
  await expect(split).toHaveCount(1);
  await expect(split).toContainText("train: 21 linhas");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.request.delete(path, { headers });
});
