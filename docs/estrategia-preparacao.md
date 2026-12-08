# Estratégia de preparação assistida

A preparação segue uma adaptação da abordagem de assistência ao utilizador descrita em Mladenovic, Lindauer e Doerr, _Automated Data Preparation for Machine Learning: A Survey_ (2026), em particular nas secções 4 (transformações), 5 (pipelines e avaliação) e 7.2.3 (interação em que o utilizador é assistido pela automação). [Versão HAL](https://hal.science/hal-05562201v1).

O artigo é uma revisão de estratégias, não um algoritmo único. A aplicação implementa regras próprias e explicáveis sobre o perfil de um CSV limitado. Não implementa os sistemas AutoML analisados no artigo, não usa um LLM para decidir reparações e não faz otimização empírica de desempenho preditivo.

## Da evidência à decisão

O utilizador escolhe classificação, regressão ou uma tarefa não supervisionada e, quando aplicável, o alvo. O diagnóstico examina o perfil do original e apresenta evidência, explicação e risco de cada recomendação. As operações são agrupadas por organização, limpeza, pré-processamento e seleção de atributos.

- Linhas integralmente iguais: propor revisão de duplicados, com opções de limpeza que podem ser carregadas explicitamente.
- Campos vazios: recomendar escolher uma política; não inventar valores nem preencher automaticamente.
- Colunas constantes ou vazias: recomendar avaliação de utilidade no domínio; não excluir automaticamente.
- Variáveis numéricas: lembrar que escala e imputação aprendida dependem da tarefa/modelo e são ajustadas apenas no treino.
- Alvo em falta: advertir que exemplos sem alvo observado não podem ser convertidos em supervisão por preenchimento inventado.
- Tipos inferidos: pedir confirmação dos significados, unidades e papéis no dicionário.

Aceitar, rejeitar ou adiar uma recomendação é distinto de aplicar uma transformação. Carregar opções sugeridas muda apenas o formulário. A limpeza continua sujeita ao seu cálculo de pré-visualização, hash de resultado e confirmação pela revisão atual, preservando o original.

## Avaliação e limites

A interface compara linhas, colunas, duplicados e células vazias do original com os da limpeza guardada. São indicadores descritivos. Diminuir uma contagem ao excluir colunas ou observações não prova que os dados representem melhor o fenómeno, nem que um modelo fique melhor. Não são calculadas precisão, desempenho de um modelo ou uma pontuação científica de qualidade.

As regras não escolhem transformações ou hiperparâmetros a partir de validação/teste. A divisão existente continua a aprender média, mediana e escala apenas na partição de treino. Métodos estratificado, por grupos e cronológico continuam disponíveis mediante configuração explícita.

## Decisões versionadas

Cada revisão guarda contexto, evidência do diagnóstico, decisões, notas, método, referência bibliográfica, hash do original e revisões de limpeza/divisão. Guardar exige a versão anterior e as revisões atuais; uma alteração concorrente devolve conflito. Há um máximo de 20 revisões por preparação, 128 KiB por revisão e um orçamento global de 128 MiB.

O histórico não é reescrito quando a limpeza ou divisão muda; passa a ser identificado como referente a uma versão anterior. O plano JSON pode ser exportado, incluindo decisões e parâmetros guardados, sem o conteúdo dos ficheiros. O ZIP de preparação inclui o histórico em `report.json`, dentro de `provenance.assistance_reviews`.

A expiração dos ficheiros bloqueia novos diagnósticos e execuções. O acesso às decisões e ao plano permanece disponível enquanto a preparação pertencer à sessão válida. A eliminação da preparação remove também as suas revisões.

## Datasets grandes

Guardar uma pesquisa ou um dataset numa coleção consulta apenas metadados: não importa ficheiros. Os resultados guardados no histórico são um índice de referências e não uma cópia do dataset. Exportar esse índice ou o plano também não inclui ficheiros de dados.

A preparação completa no servidor continua limitada a CSV/TSV UTF-8, até 20 MiB, 50 000 linhas, 128 colunas e 1 000 000 de células. Para ficheiros maiores, a [ferramenta local](preparacao-ficheiros-grandes.md) valida a estrutura e cria divisões determinísticas em disco; não aplica as recomendações de limpeza, transformação ou anotação descritas acima. O plano JSON é descritivo e pode ajudar a verificar a identidade do ficheiro antes da execução local. Analisar ou transformar valores exige acesso autorizado ao conteúdo, mesmo quando o processamento acontece junto dos dados. Não se infere qualidade interna apenas a partir dos metadados do catálogo.
