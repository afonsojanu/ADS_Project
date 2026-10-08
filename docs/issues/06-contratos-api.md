# #6 — Contratos e sequências

Estado: **Em Revisão**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

O contrato alvo descreve endpoints de descoberta, relações, repositórios, coleções, preparação, anotação e exportação. Foram registadas entradas, respostas, paginação, avisos parciais e códigos de erro. As sequências mostram pesquisa paralela por fonte e o percurso importação → configuração → divisão → exportação.

Neste momento a API executável só expõe saúde/prontidão e a documentação OpenAPI correspondente. As rotas de datasets e preparação descritas no documento não estão disponíveis.

## Como foi verificado

Os testes verificam que health funciona sem exigir PostgreSQL, que ready devolve indisponibilidade quando a ligação falha e que OpenAPI não anuncia rotas ainda inexistentes. Isto evita apresentar o contrato futuro como implementação atual.

## Limites e pontos em aberto

Concretizar schemas e exemplos completos para cada funcionalidade durante a respetiva implementação, mantendo os tipos da interface e OpenAPI alinhados. O documento permanece em revisão.

## Código, documentos e histórico

- [docs/arquitetura/contratos.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/arquitetura/contratos.md)
- [backend/src/ads/main.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/src/ads/main.py)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/06-contratos-api)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/e07b931)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/6)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Esta issue é desenho/documentação; as imagens mostram a base executável das issues #8–#10, sem transformar componentes planeados em funcionalidades prontas.
