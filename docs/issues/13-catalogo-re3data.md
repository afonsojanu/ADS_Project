# Issue #13 — Catálogo re3data

O catálogo permite pesquisar repositórios pelo nome, percorrer páginas e abrir a ficha com descrição, áreas científicas, acesso declarado e ligações à origem. A pesquisa cobre o índice completo obtido da fonte, não apenas a página apresentada. O catálogo não pesquisa datasets individuais.

O backend lê XML v40 em `/api/v40/repositories` e `/api/v40/repository/{id}`. O índice usa XML sem namespace; a ficha usa `http://www.re3data.org/schema/4-0`. A API interna expõe `GET /api/repositories?q=Zenodo&page=1&page_size=12` e `/api/repositories/r3d100010468`. O identificador é validado antes da consulta, e links na interface aceitam apenas HTTP/HTTPS.

## Evidências

Consultas reais anónimas feitas em 8 de outubro de 2026 obtiveram o índice e a ficha Zenodo (`r3d100010468`). A ficha devolve nome, URL `https://zenodo.org/`, áreas e condições gerais de acesso. Não é necessária uma conta para este percurso.

Os testes usam XML real: pesquisa sem distinção de maiúsculas, paginação local, cache, namespace da ficha, campos opcionais ausentes, XML inválido e indisponibilidade. O teste de navegador percorre pesquisa e ficha com respostas controladas, incluindo ausência de descrição e DOI. As capturas reais serão incluídas na visita guiada desta etapa.

## Decisões e limites

A documentação não define filtros ou paginação no endpoint v40 do índice. Por isso, o backend recolhe o índice e filtra por nome localmente. Cache de uma hora por processo evita repetir a recolha; a atualização falhada é apresentada como erro, sem anunciar o índice expirado como atual. Uma lock evita recolhas simultâneas. XML com DOCTYPE ou mais de 5 MB é rejeitado. Não são carregados schemas ou entidades remotas.

O acesso declarado descreve o repositório; não substitui a licença e as restrições de cada dataset. Campos ausentes são apresentados como não disponibilizados. Referências: [API oficial](https://www.re3data.org/api/doc/), [schema](https://www.re3data.org/schema), [ficha Zenodo](https://www.re3data.org/repository/r3d100010468).

Branch preservada: `issue/13-catalogo-re3data`.
