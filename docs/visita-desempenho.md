# Desempenho — resultados observados

| Cenário | Resultado | Meta |
| --- | --- | --- |
| 30 pesquisas com cache, 5 simultâneas | p95 0,056 s | até 1 s |
| Perfil CSV 20 MiB/100 colunas, 2 CPU/4 GiB | 1,373 / 0,999 / 1,040 s | até 10 s |
| Primeira pesquisa real em ambas as fontes | 0,893 s nesta execução | prazo máximo 15 s por fonte |

Os JSON em images/desempenho conservam tempos, plataforma e checksum do ficheiro sintético. São medições deste ambiente, não uma promessa sobre tempos futuros dos serviços externos. Os testes confirmam resultados parciais, espera depois de 429 e cache expirada sem fingir consulta atual.

A etapa trata de comportamento do servidor. A evidência principal é o resultado medido e os testes, em vez de uma captura decorativa de uma funcionalidade que não tem ecrã próprio.
