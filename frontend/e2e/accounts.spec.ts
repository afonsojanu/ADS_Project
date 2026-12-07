import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const webUrl = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const mailUrl = process.env.ADS_MAIL_URL ?? "http://127.0.0.1:8025";

async function emailLink(
  request: APIRequestContext,
  email: string,
  subject: string,
) {
  let identifier = "";
  await expect
    .poll(
      async () => {
        const inbox = await (
          await request.get(`${mailUrl}/api/v1/messages`)
        ).json();
        identifier =
          inbox.messages.find(
            (message: {
              ID: string;
              Subject: string;
              To: { Address: string }[];
            }) =>
              message.Subject.includes(subject) &&
              message.To.some((recipient) => recipient.Address === email),
          )?.ID ?? "";
        return identifier;
      },
      { timeout: 15000 },
    )
    .not.toBe("");
  const message = await (
    await request.get(`${mailUrl}/api/v1/message/` + identifier)
  ).json();
  const link = message.Text.match(/https?:\/\/[^\s]+/)?.[0];
  expect(link).toBeTruthy();
  return link as string;
}
async function login(page: Page, email: string, password: string) {
  await page.goto(`${webUrl}/entrar`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Entrar na conta", exact: true })
    .click();
  await expect(page).toHaveURL(/\/conta$/);
}

test("conta recupera coleções noutro navegador e associa a sessão por escolha explícita", async ({
  page,
  browser,
}) => {
  const email = `account-${crypto.randomUUID()}@example.test`,
    password = "Uma frase privada para o ensaio";
  await page.goto("/colecoes");
  await page.getByLabel("Nome da nova coleção").fill("Trabalho da sessão");
  await page
    .getByRole("button", { name: "Criar coleção", exact: true })
    .click();
  await expect(
    page.locator(".collection-tile").filter({ hasText: "Trabalho da sessão" }),
  ).toBeVisible();
  await page.goto("/registar");
  await page
    .getByLabel("O seu nome", { exact: true })
    .fill("Ana Investigadora");
  await page
    .getByLabel("Nome de utilizador", { exact: true })
    .fill("user_" + crypto.randomUUID().slice(0, 16));
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
  await page
    .getByLabel("Confirmar palavra-passe", { exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(
    page.getByRole("status").filter({ hasText: "Conta criada." }),
  ).toBeVisible();
  await login(page, email, password);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bem-vindo, Ana Investigadora.",
  );
  expect(await (await page.request.get("/api/collections")).json()).toEqual([]);
  await page
    .getByRole("button", { name: "Associar o trabalho à minha conta" })
    .click();
  await expect(page).toHaveURL(/\/colecoes$/);
  await expect(
    page.locator(".collection-tile").filter({ hasText: "Trabalho da sessão" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.locator(".collection-tile").filter({ hasText: "Trabalho da sessão" }),
  ).toBeVisible();
  const second = await browser.newContext();
  const other = await second.newPage();
  await login(other, email, password);
  await other.goto(`${webUrl}/colecoes`);
  await expect(
    other.locator(".collection-tile").filter({ hasText: "Trabalho da sessão" }),
  ).toBeVisible();
  await page.goto("/conta");
  await page.getByRole("button", { name: "Terminar sessão" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/colecoes");
  await expect(page.locator(".collection-tile")).toHaveCount(0);
  await expect(other.locator(".collection-tile")).toHaveCount(1);
  await second.close();
});

test("recuperação por email invalida a sessão antiga e permite entrar com a palavra-passe nova", async ({
  page,
}) => {
  const email = `reset-${crypto.randomUUID()}@example.test`,
    password = "Primeira frase longa de acesso";
  const headers = { "X-ADS-Request": "1" };
  expect(
    (
      await page.request.post("/api/auth/register", {
        headers,
        data: {
          name: "Investigador",
          username: "reset_" + crypto.randomUUID().slice(0, 16),
          email,
          password,
        },
      })
    ).status(),
  ).toBe(201);
  await login(page, email, password);
  await page.goto("/recuperar-acesso");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByRole("button", { name: "Enviar ligação de recuperação" })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /Se existir uma conta/ }),
  ).toBeVisible();
  await page.goto(await emailLink(page.request, email, "Recupere"));
  const next = "Uma palavra-passe nova e comprida";
  await page.getByLabel("Palavra-passe", { exact: true }).fill(next);
  await page.getByLabel("Confirmar palavra-passe", { exact: true }).fill(next);
  await page
    .getByRole("button", { name: "Guardar nova palavra-passe" })
    .click();
  await expect(page).toHaveURL(/\/entrar$/);
  expect(
    (await (await page.request.get("/api/auth/me")).json()).user,
  ).toBeNull();
  await login(page, email, next);
});

test("páginas de acesso são acessíveis e conservam o email quando o login falha", async ({
  page,
}) => {
  for (const route of [
    "/entrar",
    "/registar",
    "/recuperar-acesso",
    "/redefinir-palavra-passe",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      scan.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/entrar");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`missing-${crypto.randomUUID()}@example.test`);
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("Uma frase de acesso incorreta");
  await page
    .getByRole("button", { name: "Entrar na conta", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Email ou palavra-passe incorretos.",
  );
  await expect(page.getByLabel("Email", { exact: true })).not.toHaveValue("");
  await page.locator('.language-selector button[data-language="en"]').click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Back to your research.",
  );
});

test("falha ao confirmar a nova identidade esconde dados privados e permite recuperar", async ({
  page,
}) => {
  let identity: "first" | "failed" | "second" = "first";
  await page.route("**/api/auth/me", (route) =>
    identity === "failed"
      ? route.fulfill({ status: 503, json: { message: "Unavailable" } })
      : route.fulfill({
          json: {
            user: {
              id: identity,
              name: identity === "first" ? "Conta anterior" : "Conta atual",
              email: identity + "@example.test",
            },
            guest_collections: 0,
            guest_preparations: 0,
          },
        }),
  );
  await page.route("**/api/collections", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/auth/login", (route) => {
    identity = "failed";
    return route.fulfill({
      json: { id: "second", name: "Conta atual", email: "second@example.test" },
    });
  });
  await page.goto("/conta");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bem-vindo, Conta anterior.",
  );
  await page.goto("/entrar");
  await page.getByLabel("Email", { exact: true }).fill("second@example.test");
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("Uma frase comprida para teste");
  await page
    .getByRole("button", { name: "Entrar na conta", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "A sua conta está temporariamente indisponível.",
  );
  await expect(page.locator(".account-destinations")).toHaveCount(0);
  identity = "second";
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bem-vindo, Conta atual.",
  );
});

test("registar outra conta conserva a identidade da sessão atual", async ({
  page,
}) => {
  const email = `current-${crypto.randomUUID()}@example.test`;
  const password = "Uma frase para a identidade atual";
  const created = await page.request.post("/api/auth/register", {
    headers: { "X-ADS-Request": "1" },
    data: {
      name: "Conta Atual",
      username: "current_" + crypto.randomUUID().slice(0, 15),
      email,
      password,
    },
  });
  expect(created.status()).toBe(201);
  await login(page, email, password);
  await page.goto("/registar");
  await page.getByLabel("O seu nome", { exact: true }).fill("Outra Conta");
  await page
    .getByLabel("Nome de utilizador", { exact: true })
    .fill("other_" + crypto.randomUUID().slice(0, 15));
  await page
    .getByLabel("Email", { exact: true })
    .fill(`other-${crypto.randomUUID()}@example.test`);
  await page.getByLabel("Palavra-passe", { exact: true }).fill(password);
  await page
    .getByLabel("Confirmar palavra-passe", { exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(
    page.getByText("Já tem uma sessão iniciada nesta conta."),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/auth/me")).json()).user.email,
  ).toBe(email);
  await page.goto("/conta");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bem-vindo, Conta Atual.",
  );
});
