# APIs e normas de referência

Verificar estas condições quando implementar os conectores: limites e versões podem mudar. Nunca usar dados fictícios como se fossem resultados das fontes.

- OpenAIRE Graph V3: `https://api.openaire.eu/graph/v3/research-products?type=dataset&search=climate&page=1&pageSize=20`. Página até 100 resultados, offset até 10 000; cursor para continuar. Documentação indica 60 pedidos/hora anónimos e quota superior com token. [API](https://graph.openaire.eu/docs/apis/graph-api/), [paginação](https://graph.openaire.eu/docs/apis/graph-api/paging/), [termos](https://graph.openaire.eu/docs/apis/terms/). V4 beta não é a base inicial.
- Zenodo: `https://zenodo.org/api/records/?q=climate&type=Dataset&page=1&size=20`. Pesquisa de registos públicos; confirmar acesso anónimo por pedido real e respeitar limites/respostas. A documentação apresenta limites diferentes para search/global; não assumir ficheiros públicos quando apenas os metadados são públicos. [Documentação](https://developers.zenodo.org/).
- re3data: `https://www.re3data.org/api/v40/repositories` e `/api/v40/repository/{id}`. Catálogo de repositórios; não inferir filtros ou paginação que não estejam documentados e testados. [API](https://www.re3data.org/api/doc/).
- [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/): vocabulário RDF de catálogos e distribuições. Não é um validador de qualidade de CSV.
- [Croissant](https://docs.mlcommons.org/croissant/docs/croissant-spec.html): descrição estruturada para datasets de ML. Validar metadados/recursos com ferramenta adequada, distinguindo isso de qualidade científica dos dados.
- [FAIR](https://www.go-fair.org/fair-principles/): orientação para identificação, acesso, interoperabilidade e reutilização, sem atribuição automática de certificação.
