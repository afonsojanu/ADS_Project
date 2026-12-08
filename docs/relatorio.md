# ADS_Project — relatório do projeto

Arquitetura e Desenho de Software · Demonstração local com Docker · Outubro de 2026

## Problema e objetivo

Encontrar um dataset não basta para o usar num treino. É necessário perceber a origem, a versão, a licença, as distribuições e os limites dos dados, comparar opções e conservar as decisões tomadas na preparação. O projeto liga essa descoberta a um processo documentado de preparação, sem substituir a avaliação científica do utilizador.

O âmbito resulta do enunciado fornecido: usar EOSC/OpenAIRE e repositórios de ciência aberta, navegar metadados, filtrar, selecionar, comparar, relacionar e preparar datasets, com tratamento de normas de descrição/anotação. Não foi fornecida uma grelha adicional ou plataforma de submissão. A versão está preparada para apresentação a funcionar localmente.

## Percurso implementado

A pesquisa federada consulta OpenAIRE Graph e Zenodo. re3data apresenta um catálogo pesquisável de repositórios. Cada resultado conserva a origem e distingue campos ausentes de conflitos. Filtros são enviados antes da paginação; licença específica e formato estão limitados ao Zenodo nesta integração.

Coleções guardam snapshots na sessão do navegador. A comparação apresenta dois a quatro datasets com valores por fonte. Relações conservam tipo, direção e identificador declarados; não são inventadas a partir de títulos. As relações científicas declaradas pelo Zenodo são complementadas por uma consulta a pedido ao OpenAIRE ScholeXplorer, com direção, fornecedores, cache e indicação de resultados parciais.

O utilizador importa CSV/TSV local ou público do Zenodo, confirma as condições, inspeciona o perfil e escolhe uma limpeza. A pré-visualização não altera o original. Após confirmação, divide para treino/validação/teste e documenta o dicionário. A exportação liga partições, relatórios, licença/proveniência e descrições normalizadas. Ficheiros acima de 20 MiB podem ser validados e divididos por uma ferramenta local, com um alcance mais limitado que o percurso completo.

## Arquitetura e decisões

![Contexto e contentores](arquitetura/arquitetura.svg)

React/TypeScript apresenta os fluxos; FastAPI valida e coordena os módulos; PostgreSQL conserva relações e metadados JSONB. Conectores isolam as diferenças entre APIs. As funções CSV são independentes da base e de HTTP, permitindo testes e reprodução fora da aplicação.

Foi escolhido um monólito modular para simplificar o arranque e as transações. Conteúdo temporário limitado em BYTEA permite confirmar dados e metadados atomicamente, com expiração e eliminação coerentes. Microserviços, fila distribuída e armazenamento externo ficariam para uma carga que justificasse essa complexidade.

Revisões e hashes impedem confirmar operações antigas de outra aba. A limpeza invalida partições e uma alteração do pipeline exige rever a anotação. A exportação processa um snapshot fora da transação e revalida prazo, propriedade e revisões antes da resposta. Os diagramas Mermaid, modelo físico e ADRs editáveis estão em docs/arquitetura.

## Preparação sem fuga entre partições

Há métodos aleatório, estratificado, por grupos e cronológico. Grupos e timestamps iguais não atravessam partições. Semente, proporções, unidades e índices originais ficam registados. Imputação média/mediana e normalização aprendem parâmetros apenas no treino. Um alvo originalmente vazio não pode ser inventado por preenchimento e usado como supervisão.

O sistema não combina automaticamente todos os métodos, escolhe um horizonte de previsão ou treina modelos. Transformações numéricas usam ponto flutuante; os valores originais permanecem no pacote. Sem transformação, o texto numérico é preservado.

## Normas, anotação e reprodução

O dicionário versionado regista significado, tipo, papel e unidade das colunas, classes, tarefa, autoria, finalidade, limitações e enviesamentos. Metadados da publicação e anotações do utilizador permanecem separados.

Croissant 1.0 é validado com a biblioteca oficial mlcroissant 1.1.1, lendo todas as linhas das três partições e verificando contagens. O contexto e ficheiros são locais. O leitor CSV do SDK usa inferência pandas; NA, zeros iniciais ou inteiros grandes podem ser interpretados de outra forma. A limitação consta do pacote, e a validação não é descrita como equivalência literal de cada valor.

DCAT 3 é um mapeamento RDF com sintaxe, distribuições e checksums verificados; não uma certificação universal. FAIR é orientação. Licença desconhecida não é convertida em permissão. Dois avisos recomendados sobre citeAs/datePublished do dataset preparado privado são conservados, sem inventar publicação ou citação.

reproduce.py funciona sem dependências externas com o Python major/minor indicado. Recalcula limpeza e divisão a partir do original e dos parâmetros e compara partições, parâmetros aprendidos, índices e SHA-256. Os resultados são escritos numa pasta nova.

## Demonstração com dados reais

Foi usado o dataset Monthly water storage levels Victoria, Zenodo 23077368, versão 2025-10-31, licença CC BY 4.0 e DOI 10.5281/zenodo.23077368. O CSV importado tem 12 474 linhas e três colunas. Foram removidas 120 observações sem medição. A divisão cronológica por month_end produziu 8 592 / 1 848 / 1 914 linhas. O pacote foi validado e reproduzido, com checksums coincidentes.

![Dicionário do dataset real](images/usabilidade/02-dicionario.png)

![Exportação validada](images/exportacao/02-validado.png)

As visitas guiadas contêm capturas reais da pesquisa, filtros, fichas, coleções, comparação, relações, perfil, limpeza, divisão, anotação e exportação. As capturas não substituem os testes; identificam o comportamento observado e a fonte consultada.

## Verificação e desempenho

A regressão integrada local passou 102 testes de API/persistência, cinco testes unitários frontend e 52 percursos desktop/mobile. Tipos, formatação e build passaram. Os testes usam fixtures para não depender de APIs externas; as visitas e medições reais são registadas separadamente. Axe verificou contraste e regras WCAG nos estados observados; teclado, foco, IDs e overflow também foram testados. Isto não certifica acessibilidade integral.

| Medição                                        | Resultado               | Meta                           |
| ---------------------------------------------- | ----------------------- | ------------------------------ |
| Pesquisa com cache, 30 pedidos e 5 simultâneos | p95 0,056 s             | até 1 s                        |
| Perfil de 20 MiB/100 colunas, 2 CPU/4 GiB      | 1,373 / 0,999 / 1,040 s | até 10 s                       |
| Pesquisa externa real inicial, duas fontes     | 0,893 s nesta execução  | prazo máximo de 15 s por fonte |

O checkout limpo arrancou com os três serviços saudáveis, migração 0004, persistência após reinício e recuperação de backup numa base separada. Imagens são fixadas por digest e dependências por lockfiles. A matriz RF01–RF12/RQ01–RQ08 liga requisitos a testes, capturas e limites.

## Limites e pontos ainda por validar

A preparação aceita CSV UTF-8 até 20 MiB, 50 000 linhas, 128 colunas e 1 000 000 de células. Ficheiros/amostras expiram após 24 horas por defeito; sessões duram 30 dias. A aplicação local usa sessão anónima, sem autenticação pública ou partilha de coleções. Não foi alojada na web.

O grupo confirmou que ninguém tinha experimentado ainda a aplicação. O ensaio de usabilidade e a execução do README por outro membro permanecem por validar, com roteiro preparado. Não existe confirmação de submissão a registar: a indicação disponível é apresentar o projeto a funcionar. Estes pontos não são apresentados como trabalho humano realizado.

## Materiais entregues

Código e branches por issue no repositório privado; README, manual, contratos executáveis, diagramas/ADRs, rastreabilidade, visitas e roteiro de apresentação. Os PDFs e o exemplo exportado ficam na pasta Downloads/ADS; o arquivo do código é gerado a partir da tag da demonstração na etapa de entrega. O guião inclui alternativa com CSV local para falhas de Internet.

Referências: [OpenAIRE Graph](https://graph.openaire.eu/), [Zenodo](https://zenodo.org/records/23077368), [re3data](https://www.re3data.org/), [Croissant](https://docs.mlcommons.org/croissant/docs/croissant-spec.html), [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/).

## Evolução da interface após a primeira entrega

A issue 59 separou o início das ferramentas de pesquisa, coleções, preparação e repositórios, e acrescentou uma página sobre o projeto. A navegação preserva os rascunhos e resultados durante a visita, com histórico e foco no destino. O mapa evoluiu para um globo ilustrativo com movimento que pode ser pausado. A regressão desta evolução passou 60 percursos desktop/mobile. A primeira entrega permanece identificada pela tag v1.0.0; as novas capturas e o manual estão na [visita guiada da interface](visita-experiencia.md).

## Evolução de novembro — pesquisas rastreáveis e preparação assistida

As coleções passam a conservar pesquisas explicitamente guardadas, com critérios aplicados, estado das fontes e índice de referências. Um recibo HMAC emitido pela API impede trocar os resultados ou filtros durante a gravação. A gravação não descarrega ficheiros, não reconsulta as fontes e distingue índices históricos de novas consultas.

A preparação acrescenta diagnóstico por regras e decisões humanas versionadas, inspirado em Mladenovic, Lindauer e Doerr (2026), secções 4, 5 e 7.2.3. Não implementa um algoritmo único nem otimização preditiva. As recomendações incluem evidência e riscos; aceitar não altera dados. A execução mantém a pré-visualização e confirmação existentes, e o ajuste numérico continua restrito ao treino.

[Estratégia e limites](estrategia-preparacao.md) e [visita com capturas](visita-investigacao.md). Os limites do executor CSV permanecem explícitos: guardar o índice de um dataset grande não significa que o ficheiro inteiro possa ser processado localmente.
