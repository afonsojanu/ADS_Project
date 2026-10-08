# Issue #14 — Normalização e agregação

A pesquisa federada está em `GET /api/datasets?q=climate&page=1&page_size=12&source=all`. O backend consulta OpenAIRE e Zenodo em paralelo e mantém resultados válidos quando uma fonte falha. Se ambas falharem, devolve 503 e os códigos por fonte, sem anunciar que não existem datasets.

## Identidade e proveniência

DOIs são normalizados removendo o prefixo DOI/URL oficial e diferenças de maiúsculas. Apenas DOIs sintaticamente reconhecidos são usados como identidade. Registos com o mesmo DOI e a mesma versão declarada são agregados; versões diferentes, incluindo versão ausente versus conhecida, ficam separadas. Sem DOI válido, a identidade é fonte + ID externo. Não se usa DOI conceptual para juntar versões.

Cada resultado conserva todas as referências, metadados originais e distribuições por fonte. Campos divergentes são marcados em `conflicts` e o valor agregado fica desconhecido, em vez de escolher silenciosamente um vencedor. Autores e temas são unidos sem duplicados exatos. Títulos iguais em resultados separados geram apenas `possible_matches`, sem fusão ou relações científicas inventadas. O ID determinístico mantém a identidade entre pesquisas.

## Paginação e cache

Uma página pede o mesmo número de página a cada fonte, com tamanho por fonte; depois deduplica essa janela. A resposta indica página, total, precisão e continuação de cada fonte. Não anuncia um total global deduplicado nem promete eliminar repetições entre páginas. Para percorrer uma fonte isoladamente, usar `source=openaire` ou `source=zenodo`. A janela de offset termina em 10 000 registos.

Cache de cinco minutos por fonte/consulta/página/tamanho, limitado a 128 entradas por processo. Guarda apenas respostas bem-sucedidas; erros não são cacheados. Pedidos simultâneos iguais partilham a consulta externa. A resposta informa se veio da cache e quando foi recolhida. A cache é transitória e não substitui a persistência das coleções; mudanças externas ficam visíveis depois da expiração.

## Verificação

Testes cobrem DOI equivalente, proveniência múltipla, conflito de licença, versões distintas, ausência de DOI, correspondências incertas, resultado parcial, cache, expiração e consultas simultâneas. A UI de pesquisa é a issue #15. Branch preservada: `issue/14-agregacao-datasets`.
