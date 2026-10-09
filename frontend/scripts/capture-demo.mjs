import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/demonstracao/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("Navegador:", e.message));
  const externalRequests = [];
  await page.route("**/api/sources/**", (route) => {
    externalRequests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/api/datasets?**", (route) => {
    externalRequests.push(route.request().url());
    return route.abort();
  });
  await page.goto(new URL("/preparacao", baseURL).href, {
    waitUntil: "networkidle",
  });
  const preparation = page.locator("#preparacao");
  await preparation
    .getByLabel("CSV local", { exact: true })
    .setInputFiles(
      fileURLToPath(
        new URL("../../demo/victoria-water-storage.csv", import.meta.url),
      ),
    );
  await preparation
    .getByLabel("Licença ou condições de reutilização (se conhecidas)", {
      exact: true,
    })
    .fill("cc-by-4.0");
  await preparation.getByRole("checkbox", { name: /Li as condições/ }).check();
  const importPending = page.waitForResponse(
    (r) =>
      r.url().includes("/api/preparations?") && r.request().method() === "POST",
  );
  await preparation
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  const imported = await importPending;
  if (!imported.ok()) throw new Error(await imported.text());
  await preparation
    .getByRole("heading", {
      name: "Perfil de victoria-water-storage.csv",
      exact: true,
    })
    .waitFor();
  const summaries = await (
    await page.request.get(`${baseURL}/api/preparations`)
  ).json();
  const latest = summaries.find(
    (v) => v.filename === "victoria-water-storage.csv",
  );
  if (!latest) throw new Error("Preparação local não encontrada");
  const prepared = await (
    await page.request.get(`${baseURL}/api/preparations/${latest.id}`)
  ).json();
  const cleaning = preparation.locator(
    "section[aria-labelledby='cleaning-title']",
  );
  await cleaning
    .getByLabel("Campos vazios", { exact: true })
    .selectOption("drop");
  await cleaning.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-configuracao.png` });
  await cleaning
    .getByRole("button", { name: "Pré-visualizar limpeza" })
    .click();
  await cleaning.getByRole("heading", { name: "Antes de confirmar" }).waitFor();
  await cleaning
    .getByRole("heading", { name: "Antes de confirmar" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-previa.png` });
  await cleaning.getByRole("button", { name: "Confirmar limpeza" }).click();
  await cleaning.getByText(/Limpeza guardada:/).waitFor();
  await cleaning.getByText(/Limpeza guardada:/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-confirmada.png` });
  const splitting = preparation.locator(
    "section[aria-labelledby='split-title']",
  );
  await splitting
    .getByLabel("Coluna alvo", { exact: true })
    .selectOption("storage_ml");
  await splitting.getByLabel("Método de divisão").selectOption("temporal");
  await splitting
    .getByLabel("Coluna de grupos ou tempo")
    .selectOption("month_end");
  await splitting.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-divisao-temporal.png` });
  await splitting
    .getByRole("button", { name: "Dividir e guardar partições" })
    .click();
  await splitting
    .getByRole("heading", { name: "Partições guardadas" })
    .waitFor();
  await splitting
    .getByRole("heading", { name: "Partições guardadas" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-particoes.png` });
  const finalPrepared = await (
    await page.request.get(`${baseURL}/api/preparations/${prepared.id}`)
  ).json();
  await writeFile(
    `${output}/divisao.json`,
    JSON.stringify(
      {
        parameters: finalPrepared.parameters,
        report: finalPrepared.provenance.split_report,
      },
      null,
      2,
    ),
  );
  const annotation = preparation.locator(
    "section[aria-labelledby='annotation-title']",
  );
  await annotation
    .getByRole("heading", { name: "Documentar o dataset" })
    .waitFor();

  const values = {
    "Título do dataset preparado":
      "Armazenamento mensal de água em reservatórios de Victoria",
    "Finalidade e uso previsto":
      "Preparar observações históricas para avaliar modelos de previsão de armazenamento de água. O alvo é a medição storage_ml; a divisão cronológica separa períodos históricos e futuros.",
    "Autoria das anotações": "Grupo ADS — documentação da demonstração",
    "Limitações conhecidas":
      "Dados mensais agregados, sem variáveis meteorológicas explicativas. Foram retiradas 120 observações sem medição. A validação de um modelo e um horizonte de previsão adequado ficam fora desta aplicação.",
    "Possíveis enviesamentos":
      "A cobertura limita-se aos reservatórios publicados em Victoria. Disponibilidade e capacidade diferem entre reservatórios; o conjunto não representa outros territórios.",
    "Significado de reservoir": "Nome do reservatório na publicação de origem.",
    "Significado de month_end":
      "Data de referência mensal da medição, conservada do CSV original.",
    "Significado de storage_ml":
      "Volume de água armazenada, em megalitros, conforme nome do campo da fonte.",
    "Unidade (se aplicável) de storage_ml": "ML",
  };
  for (const [label, text] of Object.entries(values))
    await annotation.getByLabel(label, { exact: true }).fill(text);
  await annotation
    .getByLabel("Tipo documentado de month_end")
    .selectOption("datetime");
  await annotation.getByLabel("Papel de month_end").selectOption("time");
  await annotation.getByLabel("Papel de reservoir").selectOption("group");
  await annotation.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-contexto.png` });
  await annotation
    .getByRole("button", { name: "Guardar dicionário e contexto" })
    .click();
  await annotation.getByText("Anotação guardada: versão 1.").waitFor();
  await annotation
    .getByLabel("Significado de month_end", { exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-dicionario.png` });
  const versions = await (
    await page.request.get(
      `${baseURL}/api/preparations/${prepared.id}/annotations`,
    )
  ).json();
  await writeFile(`${output}/anotacao.json`, JSON.stringify(versions, null, 2));
  const exporting = preparation.locator(
    "section[aria-labelledby='export-title']",
  );
  await exporting.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-exportar.png` });
  const pendingDownload = page.waitForEvent("download");
  await exporting
    .getByRole("button", { name: "Validar e descarregar pacote ZIP" })
    .click();
  const download = await pendingDownload;
  const destination =
    process.env.ADS_DEMO_DEST ??
    join(homedir(), "Downloads", "ADS", "ADS_Dataset_Demonstracao_1.0.0.zip");
  await download.saveAs(destination);
  await exporting.getByText(/Pacote validado e descarregado/).waitFor();
  await page.screenshot({ path: `${output}/02-validado.png` });
  console.log("Pacote real guardado:", destination);
  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(new URL("/preparacao", baseURL).href, {
    waitUntil: "networkidle",
  });
  await mobilePage.context().addCookies(await context.cookies());
  await mobilePage.reload({ waitUntil: "networkidle" });
  await mobilePage
    .locator("#preparacao")
    .getByRole("heading", {
      name: "Perfil de victoria-water-storage.csv",
      exact: true,
    })
    .waitFor();
  await mobilePage
    .locator("#preparacao")
    .getByRole("heading", {
      name: "Perfil de victoria-water-storage.csv",
      exact: true,
    })
    .scrollIntoViewIfNeeded();
  await mobilePage.screenshot({ path: `${output}/04-mobile.png` });
  if (
    await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    )
  )
    throw new Error("Deslocamento horizontal da página móvel");
  await writeFile(
    `${output}/capturas.json`,
    JSON.stringify(
      {
        prepared: {
          id: prepared.id,
          filename: prepared.provenance.filename,
          sha256: prepared.provenance.sha256,
          size_bytes: prepared.provenance.size_bytes,
          profile: { ...prepared.provenance.profile, sample: undefined },
          checksum_validation: prepared.provenance.checksum_validation,
        },
        capturedAt: new Date().toISOString(),
        baseURL,
        context:
          "Importação local do CSV real conservado em demo, com proveniência e licença documentadas; não é uma consulta externa. Pixel 7 partilha explicitamente a sessão da demonstração.",
        external_requests: externalRequests.length,
        source_record: "https://zenodo.org/records/23077368",
      },
      null,
      2,
    ) + "\n",
  );
  await mobile.close();
  if (externalRequests.length)
    throw new Error("O ensaio local não pode consultar fontes externas");
  await context.close();
} finally {
  await browser.close();
}
