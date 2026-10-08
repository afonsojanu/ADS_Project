# #7 — Decisões e implantação

Estado: **Em Revisão**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foram registadas cinco decisões: monólito modular; React/FastAPI; PostgreSQL e migrações; originais imutáveis com preparação reproduzível; acesso e interpretação da conformidade. Cada decisão apresenta contexto, alternativas e consequências.

O diagrama de implantação descreve a primeira execução local. A base de dados fica na rede do projeto e a interface encaminha /api para o backend. Foram separadas as condições da demonstração local das que seriam necessárias para publicar na web.

## Como foi verificado

O Compose atual demonstra o caminho navegador → frontend → API → PostgreSQL. O arranque foi confirmado localmente e no CI Linux. O volume privado de ficheiros de preparação é uma decisão para a fase de processamento; ainda não faz parte dos serviços executáveis.

## Limites e pontos em aberto

Rever as decisões em grupo e quando houver medições. Não existe alojamento público configurado nem conformidade FAIR/Croissant comprovada por esta documentação.

## Código, documentos e histórico

- [docs/arquitetura/decisoes.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/arquitetura/decisoes.md)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/07-decisoes-implantacao)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/3870a62)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/7)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Esta issue é desenho/documentação; as imagens mostram a base executável das issues #8–#10, sem transformar componentes planeados em funcionalidades prontas.
