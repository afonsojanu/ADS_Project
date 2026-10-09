export async function navigate(page, path) {
  const toggle = page.getByRole("button", { name: "Abrir navegação" });
  if (await toggle.isVisible()) await toggle.click();
  await page.locator(`#main-navigation a[href="${path}"]`).click();
  await page.waitForURL((url) => url.pathname === path);
  if (await page.locator(".menu-toggle").isVisible())
    await page.getByRole("button", { name: "Abrir navegação" }).waitFor();
  await page
    .locator(".page-enter:not([hidden])")
    .evaluate((element) =>
      Promise.all(
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
}
