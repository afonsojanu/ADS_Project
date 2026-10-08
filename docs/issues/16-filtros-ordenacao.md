# Issue #16 — Filtros e ordenação

A pesquisa permite escolher fonte, tema, acesso e ordenação. Ao escolher Zenodo, ficam disponíveis licença específica e formato de ficheiro. Os filtros são enviados à API externa antes da paginação; não se filtra apenas a página atual como se fosse o universo completo. Os critérios submetidos permanecem visíveis e acompanham a paginação. “Limpar filtros” limpa o formulário para a próxima pesquisa.

OpenAIRE usa `subjects`, `accessRightLabel` e `sortBy`. Valores de tema e acesso são delimitados e escapados como literais; a validação real identificou a exigência de aspas nos valores com espaços. Zenodo usa consulta composta com `keywords`, `access_right`, `license.identifier` e `filetype`; os valores dos filtros são escapados. O texto de pesquisa Zenodo é tratado como literal, sem sintaxe avançada que permita contornar filtros. A cache inclui todos os filtros e ordenação na chave.

## Evidências

Consultas reais em 8 de outubro de 2026: Zenodo, `climate`, acesso aberto, licença `cc-by-4.0`, ficheiro CSV e ordenação recente devolveu dois registos na página e 2 640 na fonte; ambos declaravam a licença e ficheiros CSV. OpenAIRE, `climate`, tema `climate`, acesso aberto e ordenação por publicação recente devolveu dois registos e 18 359 na fonte; ambos declaravam `OPEN`. Os totais são observações datadas.

Testes verificam parâmetros globais, aspas/escape, ordenação, recusa de combinações não suportadas e separação da cache entre variantes de filtro. O teste de navegador verifica disponibilidade dos controlos, manutenção de critérios na paginação e limpeza.

## Limites explícitos

Não há filtro documentado OpenAIRE por licença específica ou extensão de ficheiro. Esses controlos são desativados fora de Zenodo, e a API rejeita combinações incompatíveis em vez de devolver resultados sem cumprir o filtro. Metadados ausentes podem não corresponder ao filtro. CSV significa pelo menos um ficheiro declarado com essa extensão; não garante qualidade tabular ou autorização para treino.

A ordenação é aplicada em cada fonte. Não existe ranking global comparável. “Mais recentes” usa data de publicação no OpenAIRE e a ordenação `mostrecent` do Zenodo; não se presume equivalência das datas. O tema pesquisa campos de assuntos/palavras-chave, cuja cobertura varia entre fontes.

Referências: [filtros OpenAIRE](https://graph.openaire.eu/docs/apis/graph-api/research-products/filtering/), [ordenação OpenAIRE](https://graph.openaire.eu/docs/apis/graph-api/research-products/sorting/), [guia de pesquisa Zenodo](https://help.zenodo.org/guides/search/), [API Zenodo](https://developers.zenodo.org/).

Branch preservada: `issue/16-filtros-ordenacao`.
