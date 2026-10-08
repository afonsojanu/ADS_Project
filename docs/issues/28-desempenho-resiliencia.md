# Issue #28 — Desempenho e falhas externas

## Resultados medidos

A pesquisa real por climate consultou OpenAIRE e Zenodo em 0,893 s, sem cache inicial, com 20 resultados por fonte. Depois, 30 pesquisas locais, cinco simultâneas, tiveram percentil 95 de 0,056 s, abaixo da meta de 1 s. São tempos desta execução local, não uma garantia da disponibilidade futura das APIs.

O perfil foi medido três vezes num contentor sem rede, limitado a 2 CPU e 4 GiB. O CSV sintético tem exatamente 20 MiB, 9 532 linhas, 100 colunas e SHA-256 registado. Tempos: 1,373 / 0,999 / 1,040 s; máximo de memória observado no processo: 246 568 KiB. A meta era 10 s. Este resultado refere-se a colunas textuais sintéticas; não é uma avaliação de todas as distribuições ou de treino de modelos.

Os scripts em backend/scripts/benchmark_profile.py e benchmark_search.py permitem repetir as medições. Os resultados brutos ficam em docs/images/desempenho, incluindo plataforma, Python, dimensão, checksum e tempos. O contentor corresponde à imagem local construída para a issue 27; a alteração desta issue atua nos cenários de falha, sem modificar o perfil ou a cache bem-sucedida.

## Falhas e política de pedidos

A consulta federada tem um prazo total de 15 s por fonte, além do timeout do cliente. Cada consulta faz uma tentativa; não existe repetição automática de pedidos que possa prolongar o prazo ou intensificar uma limitação. Depois de 429, a fonte fica em espera durante Retry-After, aceitando segundos ou data HTTP, com intervalo limitado a 1–3 600 s e 60 s por defeito. A outra fonte continua disponível. A interface distingue limite de pedidos e timeout.

A cache dura cinco minutos. Ao expirar, uma falha de atualização é indicada como falha; os dados antigos não são apresentados como uma consulta atual bem-sucedida. Campos ausentes continuam desconhecidos. Uma resposta externa inválida ou um erro 5xx mantém os resultados das restantes fontes.

## Verificação

Os 27 testes de descoberta/conectores/resiliência passaram. Os três testes de resiliência passaram também após acrescentar o caso Retry-After. Cobrem timeout, 429, 503, dados incompletos, partilha de pedidos em curso, expiração da cache e ausência de conteúdo privado nas mensagens. O teste adicional verifica o contrato Retry-After. Os limites e os resultados cumprem RQ01 e RQ02 no ambiente medido.
