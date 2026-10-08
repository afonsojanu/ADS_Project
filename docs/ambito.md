# Âmbito do projeto

## Enunciado disponível

> Projeto 2 – Aplicação para descoberta de recursos do tipo datasets em repositórios de ciência aberta.
>
> A aplicação deverá usar a infraestrutura e o ecossistema de serviços (via APIs) e ferramentas para a ciência aberta EOSC/OpenAIRE, nomeadamente OpenAIRE graph, repositórios R3Data (v.g. Zenodo), etc.
>
> Deverá ser permitida a navegação nos metadados que caracterizam os recursos do tipo dataset, bem como filtrar, selecionar, comparar, relacionar e preparar os datasets, para efeitos de treino de modelos de inteligência artificial, de acordo com as necessidades dos utilizadores dos datasets.
>
> Deverão ser adotadas e suportado o tratamento de normas existentes sobre o tratamento e anotação de datasets em inteligência artificial.

Este texto é a única especificação recebida. Não existe grelha de avaliação, prazo ou lista de diagramas adicionais disponível. As escolhas abaixo são decisões do grupo, sujeitas a revisão, e não requisitos atribuídos ao docente.

## Interpretação

| Pedido | Resposta prevista |
| --- | --- |
| Ecossistema EOSC/OpenAIRE | Conectores reais OpenAIRE Graph, Zenodo e catálogo re3data. |
| Navegar nos metadados | Pesquisa paginada, ficha de dataset e ligação à origem. |
| Filtrar e selecionar | Filtros explícitos e coleções persistentes. |
| Comparar e relacionar | Comparação de campos e navegação em relações fornecidas pelas fontes. |
| Preparar para IA | Perfil tabular, limpeza configurável, partições e exportação reproduzível. |
| Normas e anotação | Modelo inspirado em DCAT 3/Schema.org, exportação Croissant validada e dicionário de dados/rótulos. |

## Decisões de trabalho

- Começar por CSV UTF-8, máximo 20 MiB por importação, sem arquivos comprimidos. Ficheiros tabulares locais podem ser associados à coleção com origem declarada.
- Não treinar modelos: produzir entradas documentadas para treino e avaliação.
- Preservar o original e guardar parâmetros, versões, identificadores e autoria das anotações.
- Não supor licença, acesso, tema, qualidade ou adequação quando a fonte não os informa.
- Relações devem ter uma fonte verificável. Semelhança de texto não cria uma relação científica.
- Execução local reproduzível é a primeira forma de demonstração. Publicação na web só após configuração de acesso e validação de segurança.
- A primeira sessão é isolada por identificador opaco guardado num cookie; esse mecanismo não substitui contas se for necessária colaboração multiutilizador. A política final de acesso está pendente.

## Questões ainda abertas

Norma específica exigida pelo docente, aceitação de CSV como formato inicial, prazos, constituição do grupo, critérios de avaliação, requisitos de alojamento e necessidade de contas/partilha. O projeto deve avançar com estas hipóteses registadas; não se declara que foram confirmadas pelo docente.

## Limites

Não inclui anotação de imagens/vídeo, repositório próprio de grandes datasets, treino de modelos ou certificação FAIR. FAIR orienta a documentação; DCAT descreve catálogos; Croissant descreve estrutura e recursos. Nenhum deles prova, por si só, que um dataset é adequado a uma tarefa.
