# ADS_Project — Divisão dos dados

Usámos o CSV real Zenodo 23077368, depois de retirar 120 linhas com medições vazias. O alvo é storage_ml e a divisão cronológica usa month_end, mantendo o mesmo mês numa única partição.

## Configuração

Escolhemos 70% das datas para treino, 15% para validação e o restante para teste. Não aplicámos transformações numéricas neste exemplo.

![Configuração cronológica](images/divisao/01-divisao-temporal.png)

## Resultado verificado

Contagens obtidas: test: 1914 linhas, train: 8592 linhas, validation: 1848 linhas. As proporções referem-se a datas distintas; o número de linhas depende dos reservatórios presentes em cada mês.

![Partições conservadas](images/divisao/02-particoes.png)

As linhas originais estão associadas a uma única partição. Alterar a limpeza invalida este resultado e exige uma nova divisão. A exportação será disponibilizada na issue #26.
