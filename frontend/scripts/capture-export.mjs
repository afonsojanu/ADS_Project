import { chromium, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baseURL = process.env.ADS_WEB_URL ?? "http://127.0.0.1:5180";
const output = fileURLToPath(
  new URL("../../docs/images/exportacao/", import.meta.url),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("Navegador:", e.message));
  await page.goto(new URL("/pesquisa", baseURL).href, {
    waitUntil: "networkidle",
  });
  await page.getByLabel("O que procura?").fill("climate");
  await page
    .getByRole("combobox", { name: "Fonte", exact: true })
    .selectOption("zenodo");
  await page
    .getByRole("combobox", { name: "Acesso", exact: true })
    .selectOption("open");
  await page
    .getByRole("combobox", { name: "Licença específica (Zenodo)" })
    .selectOption("cc-by-4.0");
  await page
    .getByRole("combobox", { name: "Formato de ficheiro (Zenodo)" })
    .selectOption("csv");
  const pending = page.waitForResponse(
    (r) => r.url().includes("/api/datasets?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Pesquisar datasets" }).click();
  const response = await pending;
  if (response.status() !== 200) throw new Error("Consulta real indisponível");
  const result = await response.json();
  if (!result.items.length) throw new Error("Não há datasets para capturar");
  await page
    .getByRole("heading", { name: "Resultados para “climate”" })
    .waitFor();
  await page.locator("#pesquisa").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/01-filtros-reais.png` });
  await page
    .getByRole("button", { name: /Ver ficha/ })
    .first()
    .click();
  await page.locator(".dataset-detail .detail-card").first().waitFor();
  if (await page.getByText(/Não foi possível atualizar:/).count())
    throw new Error("A ficha real não foi atualizada");
  await page.locator(".dataset-detail").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/02-ficha-real.png` });
  await page
    .getByRole("button", { name: /Inspecionar este CSV.*data.csv/ })
    .click();
  const preparation = page.locator("#preparacao");
  await preparation.getByRole("checkbox", { name: /Li as condições/ }).check();
  await preparation.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/03-condicoes-importacao.png` });
  const importPending = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/preparations/zenodo") &&
      r.request().method() === "POST",
  );
  await preparation
    .getByRole("button", { name: "Importar e apresentar perfil" })
    .click();
  const imported = await importPending;
  if (!imported.ok())
    throw new Error(`Importação real falhou: ${await imported.text()}`);
  const prepared = await imported.json();
  await preparation
    .getByRole("heading", { name: "Perfil de data.csv", exact: true })
    .waitFor();
  await preparation
    .getByRole("heading", { name: "Perfil de data.csv", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/04-perfil-real.png` });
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
    join(homedir(), "Downloads", "ADS", "ADS_Dataset_Demonstracao.zip");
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
    .getByRole("heading", { name: "Perfil de data.csv", exact: true })
    .waitFor();
  await mobilePage
    .locator("#preparacao")
    .getByRole("heading", { name: "Perfil de data.csv", exact: true })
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
          "Importação real do CSV Zenodo e perfil PostgreSQL; sem respostas simuladas. Pixel 7 partilha explicitamente a sessão da demonstração.",
        query: "climate",
        filters: {
          source: "zenodo",
          access: "open",
          license: "cc-by-4.0",
          format: "csv",
        },
        selected: result.items[0].sources.map((s) => ({
          source: s.source,
          id: s.external_id,
          doi: s.doi,
        })),
        sources: result.sources,
      },
      null,
      2,
    ) + "\n",
  );
  await mobile.close();
  await context.close();
} finally {
  await browser.close();
}
