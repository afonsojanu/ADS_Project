# Verificar uma alteração

## Percurso de investigação — 7 de dezembro de 2026

Foram verificadas a triagem de referências guardadas entre páginas, a comparação a pedido com a origem, a associação de coleção/decisão à importação Zenodo, o plano apenas descritivo para CSV acima do limite e o dossiê exportável. Os testes cobrem metadados incompletos, alterações de licença e ficheiros grandes.

Na base PostgreSQL de teste separada passaram **144 testes backend**; no frontend passaram **21 testes unitários**, formatação e build. Os novos percursos de browser passaram em computador e telemóvel. A regressão geral encontrou e permitiu corrigir um formulário duplicado na Biblioteca. Uma execução posterior na instância isolada passou **124 de 130** percursos; os seis testes de contas usavam portas fixas do ambiente habitual, foram corrigidos e passaram separadamente na instância isolada. A execução integral no CI do commit final é a referência para a suite conjunta. Uma repetição na instância habitual encontrou o limite de novas sessões acumulado pelos ensaios, sem apagar os dados de trabalho.

## Comandos locais

Backend: `uv run ruff check src tests migrations`, `uv run ruff format --check src tests migrations` e `uv run pytest`. Sem `ADS_TEST_DATABASE_URL`, os testes de persistência são assinalados como ignorados; isso não prova a integridade da base.

Para persistência, arrancar PostgreSQL de desenvolvimento com o override documentado, criar uma base `ads_test`, aplicar migrações nessa base e definir `ADS_TEST_DATABASE_URL` antes dos testes. A configuração de teste nunca deve apontar para dados de trabalho.

Frontend: `npm run format:check`, `npm run build` e `npm test`. Com o Compose em execução, instalar Chromium com `npx playwright install chromium` e executar `npm run test:e2e`.

## CI

GitHub Actions verifica API, migrações, persistência, interface e arranque Docker/navegador. A base de teste é efémera e os testes de persistência não podem ser ignorados no CI. As dependências usam lockfiles e as actions são fixadas por commit. Não são feitas pesquisas externas nos testes de rotina.

Falhas têm relatório de testes ou trace/screenshot, conforme o job. O smoke test valida apenas a base atual; não substitui o percurso completo exigido em #29. Um build verde não certifica qualidade científica, licenciamento ou conformidade dos datasets.

## Primeira etapa — 8 de outubro de 2026

Verificação local em macOS arm64, Node 26, Python 3.12 e contentores Linux:

- Nove testes backend passaram, incluindo três de integridade/persistência numa base PostgreSQL separada.
- Três testes frontend passaram; tipos, formatação e build de produção válidos.
- Oito verificações Playwright passaram, em computador e telemóvel: arranque, fontes, teclado, ausência de overflow e indisponibilidade da API.
- Compose construiu e arrancou os três serviços com healthchecks; migração aplicada automaticamente e schema sem diferenças para o modelo.

Estes resultados referem-se à fundação. Pesquisa integrada e preparação continuam por implementar. A validação GitHub Actions deve ser consultada na execução associada a cada commit.

## Validação integrada — 8/9 de outubro de 2026

Foram implementadas as funcionalidades de descoberta e preparação. A regressão local passou 101 testes API/persistência, cinco testes frontend e 52 percursos desktop/mobile. O percurso integrado executa a preparação pela interface até ao ZIP validado. Axe e teclado verificam estados observados sem alegar certificação integral. O checkout limpo confirmou migrações, prontidão, persistência e recuperação de backup. Ver rastreabilidade.md e os registos das issues 28–30 para resultados e limites.

## Interface por páginas — issue 59

A regressão da reorganização passou 60 percursos desktop/mobile, incluindo preparação/exportação, pausa do globo, movimento reduzido, estado conservado entre páginas, histórico e links antigos. Após os ajustes finais do menu e disponibilidade das etapas, oito percursos de navegação, acessibilidade e preparação completa voltaram a passar. Cinco testes frontend e a compilação TypeScript/Vite passaram.

O script `frontend/scripts/capture-experience.mjs` verificou as seis páginas em 320, 393, 768, 1024 e 1440 px: 30 combinações sem deslocamento horizontal e sem erros de JavaScript. As capturas reais e o registo estão em `docs/images/experiencia`. Esta evidência automatizada não substitui o ensaio independente por um colega.
