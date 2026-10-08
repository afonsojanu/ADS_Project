# Issue #15 — Pesquisa na aplicação

A aplicação tem formulário de pesquisa de datasets, escolha de fontes, lista de resultados e paginação. Os cartões mostram título, descrição curta, identificador, acesso, licença e ligações à origem. Descrições HTML da fonte são convertidas em texto; não se executa HTML externo. Links aceitam apenas HTTP/HTTPS e abrem com `noreferrer`.

Os critérios submetidos são guardados durante a paginação, mesmo que o utilizador esteja a editar o formulário para uma pesquisa seguinte. Uma nova consulta cancela a anterior e ignora respostas antigas. Há estados para início, carregamento, ausência de resultados, pesquisa parcial, erro e nova tentativa, com timeout no navegador.

## Evidências

Pesquisa real por `climate`, a 8 de outubro de 2026, respondeu com ambas as fontes disponíveis. Na captura com 12 registos por fonte, a primeira página apresenta 24 datasets; a segunda página também foi consultada. Os totais pertencem a cada fonte, mudam ao longo do tempo e não são somados como total global. O re3data continua num catálogo independente.

Os testes de navegador executam os percursos em computador e telemóvel: pesquisa parcial conserva os resultados Zenodo quando OpenAIRE falha; paginação mantém termo e página; indisponibilidade total não é confundida com resultado vazio; nova tentativa e fim de paginação funcionam. O conjunto com página inicial e catálogo tem 14 verificações de navegador. As respostas controladas dos testes não são anunciadas como consultas reais.

Na revisão independente, foi corrigida a limpeza de consultas externas quando um pedido é cancelado. A tarefa partilhada passa a gerir a própria cache e limpeza; existe teste de regressão. Também foi acrescentado regresso à lista quando uma ficha de repositório falha. Consultas simultâneas em curso têm limite de 128 chaves.

## Limites

Esta issue entrega descoberta e ligações às fontes. Ficha interna completa, filtros avançados, seleção, comparação, relações e preparação continuam nas issues seguintes. As correspondências entre títulos são sugestões, não equivalência provada. Licenças em conflito ou ausentes ficam explícitas; não há aprovação automática para treinar modelos.

Branch preservada: `issue/15-pesquisa-federada`. Ver [visita guiada desta etapa](../visita-descoberta.md).
