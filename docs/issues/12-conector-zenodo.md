# Issue #12 — Conector Zenodo

O backend pesquisa registos públicos do tipo dataset em `GET /api/sources/zenodo/datasets?q=climate&page=1&page_size=20` e consulta fichas por identificador numérico em `/api/sources/zenodo/datasets/{identifier}`. Registos de publicações são excluídos. A pesquisa federada e a interface de resultados pertencem às issues #14 e #15.

O mapeamento preserva DOI da versão, versão declarada, título, autores, descrição, temas, licença, acesso e identificadores relacionados. A resposta original conserva também o DOI conceptual, distinguindo a identidade do conjunto das suas versões. Cada distribuição inclui nome, tamanho, checksum e condição de acesso; só anuncia URL de download quando o acesso declarado é `open`. Não são descarregados ficheiros nesta etapa.

## Verificação

Em 8 de outubro de 2026, pesquisa anónima por `climate`, limitada a datasets, devolveu HTTP 200 e 25 920 resultados declarados. A consulta individual do registo `23077368` também devolveu HTTP 200: “Monthly water storage levels, Victoria”, DOI `10.5281/zenodo.23077368`, versão `2025-10-31`, licença `cc-by-4.0` e seis ficheiros declarados, incluindo CSV. Estes valores identificam a captura, não resultados permanentes.

A fixture reduzida preserva dois registos reais e a paginação. Os testes verificam pesquisa, ficha, versões, distribuições, campos ausentes, acesso restrito, recusa de publicações, erro externo e validação de identificador. A CI não depende da disponibilidade do Zenodo.

## Limites

Não foi necessária conta para ler estes registos públicos. Sem token no frontend ou URLs arbitrárias de fontes. O cliente usa timeout configurável, não segue redirecionamentos e trata 429 sem novas tentativas automáticas. A janela de pesquisa está limitada a 10 000 resultados; cache e agregação ficam para a issue #14.

A descrição pode conter HTML da fonte e deve ser apresentada como texto ou sanitizada quando a ficha visual for implementada. Metadados públicos não autorizam automaticamente downloads ou treino: as licenças e restrições continuam a ter de ser verificadas.

Referência: [documentação oficial Zenodo](https://developers.zenodo.org/). Branch: `issue/12-conector-zenodo`.
