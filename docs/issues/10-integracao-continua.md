# #10 — CI e verificações

Estado: **Em Produção**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foram configurados três jobs GitHub Actions: API/persistência; interface/build; arranque Docker/navegador. Usam lockfiles e actions fixadas por commit. O backend aplica as migrações numa base de teste e confirma que os testes de persistência não foram ignorados.

Os testes Playwright cobrem desktop e mobile, fontes, teclado, ausência de overflow, prontidão real e indicação de indisponibilidade. Uma falha inicial de configuração foi corrigida isolando o teste das variáveis de CI. O workflow corre em Pull Requests e em main, evitando duplicar execuções de uma mesma branch.

## Como foi verificado

O [Pull Request #33](https://github.com/afonsojanu/ADS_Project/pull/33) foi integrado após aprovação das verificações. O [CI de main](https://github.com/afonsojanu/ADS_Project/actions/runs/37833912701) também passou. A base tem 9 testes backend, 3 testes frontend e 8 verificações de navegador. Os relatórios/trace ficam ligados à execução quando aplicável.

## Limites e pontos em aberto

Os testes cobrem a fundação existente, não pesquisa externa, preparação, licenciamento ou qualidade científica. A screenshot do estado indisponível é um cenário simulado de UI, não prova de uma falha real do PostgreSQL. O comando de capturas documenta como reproduzir as imagens.

## Código, documentos e histórico

- [.github/workflows/ci.yml](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/.github/workflows/ci.yml)
- [frontend/e2e/home.spec.ts](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/frontend/e2e/home.spec.ts)
- [docs/verificacao.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/verificacao.md)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/10-integracao-continua)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/3a3b466)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/10)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Ver o passo 5 para o cenário de falha simulado e o passo 7 para a evidência do CI.
