# #4 — Contexto, contentores e componentes

Estado: **Em Revisão**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foram criados diagramas Mermaid de contexto, contentores e componentes. O desenho separa React/TypeScript, FastAPI, PostgreSQL, armazenamento privado e serviços externos. Dentro do backend, ficam identificados pesquisa, conectores, normalização, coleções, preparação e anotação/exportação.

A escolha é um monólito modular: permite uma execução simples nesta fase e concentra mudanças das APIs nos conectores, sem misturar protocolo externo com regras de preparação.

## Como foi verificado

Os diagramas são editáveis no repositório e renderizados pelo GitHub. A base executável já corresponde a frontend/API/PostgreSQL. Conectores, pipeline e armazenamento de ficheiros preparados são componentes do desenho alvo; ainda não foram implementados.

## Limites e pontos em aberto

Rever as fronteiras e responsabilidades com o grupo. Atualizar o desenho quando os conectores e a preparação forem implementados, para evitar que a documentação fique diferente do código.

## Código, documentos e histórico

- [docs/arquitetura/visao.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/arquitetura/visao.md)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/04-arquitetura)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/25cb688)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/4)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Esta issue é desenho/documentação; as imagens mostram a base executável das issues #8–#10, sem transformar componentes planeados em funcionalidades prontas.
