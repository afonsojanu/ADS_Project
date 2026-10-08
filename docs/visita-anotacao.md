# ADS_Project — Dicionário e contexto

Documentámos o CSV real Zenodo 23077368 para uma demonstração de regressão sobre armazenamento de água. O texto é uma anotação local da demonstração; não é apresentado como declaração do repositório.

## Explicar o uso previsto

A finalidade, autoria, limitações e possíveis enviesamentos ficam visíveis antes de exportar. Neste exemplo, reconhecemos a cobertura limitada a Victoria e a ausência de variáveis meteorológicas explicativas.

![Finalidade e contexto da demonstração](images/anotacao/01-contexto.png)

## Descrever as colunas

Reservoir identifica o reservatório, month_end é a referência mensal e storage_ml é a medição alvo. Tipo, unidade e papel são confirmados no dicionário.

![Dicionário guardado](images/anotacao/02-dicionario.png)

O histórico conserva cada versão com data. Recarregar a aplicação recupera o conteúdo da sessão. Gravar a partir de uma versão antiga exige atualizar a preparação.
