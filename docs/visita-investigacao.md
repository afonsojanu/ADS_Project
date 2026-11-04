# Da pesquisa guardada à preparação assistida

Visita de 4 de novembro de 2026 às funcionalidades das issues 91 e 92. A aplicação funciona localmente em Docker em http://127.0.0.1:5180. A investigação começa nas referências; ficheiros só entram na preparação através de uma importação explícita.

## Guardar o percurso de descoberta

Crie uma coleção, execute uma pesquisa e escolha Guardar pesquisa. O registo conserva o termo e os filtros aplicados pelo servidor, ordenação, página, estado das fontes e referências encontradas. Alterar campos sem executar outra consulta não modifica os critérios do registo guardado.

Na coleção, Histórico de pesquisas mostra quando a consulta foi realizada, quais as fontes que responderam e se houve falhas. Uma página guardada não é apresentada como todos os resultados existentes num repositório. O estado em cache e as datas de recolha das fontes são conservados.

![Histórico de uma pesquisa real, com critérios e estado das fontes.](images/research91-92/01-historico.png)

## Consultar um índice sem descarregar os datasets

Abra Ver índice guardado. A tabela reúne título, DOI, versão e referências à origem. São metadados de catálogo, não os ficheiros científicos. A dimensão de um ficheiro não obriga a descarregá-lo para guardar a sua referência.

Exportar índice JSON descarrega apenas este registo leve. Repetir pesquisa executa uma consulta nova com os critérios guardados; não reescreve o índice antigo. Para guardar o novo resultado, confirme novamente a gravação. Retirar do histórico tem confirmação e não elimina os ficheiros nos repositórios externos.

![Primeira parte do índice de referências, sem conteúdo dos datasets.](images/research91-92/02-indice.png)

![Histórico num ecrã de telemóvel.](images/research91-92/03-historico-mobile.png)

## Preparar com assistência e decisão humana

A estratégia é inspirada na revisão de Mladenovic, Lindauer e Doerr (2026), especialmente nas secções 4, 5 e 7.2.3. Não se trata de implementar um algoritmo único do artigo nem de treinar um modelo. [Fundamentação e limites](estrategia-preparacao.md).

Importe um CSV autorizado. Em Preparação assistida, indique a tarefa e, quando aplicável, a coluna alvo. Analisar e recomendar devolve sugestões por regras, fundamentadas no perfil do original. Cada sugestão apresenta evidência, explicação e risco.

As capturas seguintes usam exemplo_sintetico_artigo.csv, com quatro linhas criadas para demonstrar duplicados, vazios e uma coluna constante. Não são dados científicos nem uma validação de desempenho de IA.

![Contexto, diagnóstico e indicadores descritivos da preparação.](images/research91-92/04-preparacao-assistida.png)

## Distinguir recomendar de aplicar

Para cada recomendação, pode aceitar, rejeitar ou adiar e acrescentar uma justificação. Guardar decisões não transforma dados. No caso de duplicados, Usar opções sugeridas na limpeza preenche o formulário; a execução continua dependente de Pré-visualizar limpeza e Confirmar limpeza.

![Recomendação de duplicados com risco explícito e justificação do utilizador.](images/research91-92/05-evidencia-e-risco.png)

O painel compara linhas, colunas, duplicados e células vazias do original com o resultado da limpeza guardada. Se ainda não confirmou uma limpeza, as duas colunas coincidem. Reduções de contagens não são apresentadas como melhoria científica nem preditiva.

![Indicadores antes e depois; guardar uma decisão não alterou os dados.](images/research91-92/06-avaliacao.png)

## Conservar decisões e versões

Cada revisão guarda contexto, recomendações, notas e revisões de limpeza/divisão. Depois de alterar o pipeline, decisões antigas continuam consultáveis, mas são identificadas como anteriores. Uma resposta antiga não pode sobrepor uma gravação recente. Após a expiração dos ficheiros, continuam disponíveis o histórico e a exportação do plano enquanto a sessão for válida.

![Histórico das decisões guardadas para a versão da preparação.](images/research91-92/07-decisoes.png)

Exportar plano JSON conserva parâmetros e a última revisão, sem incluir ficheiros nem executar transformações. O pacote ZIP de uma preparação executada inclui o histórico de decisões em report.json. Um plano descritivo não permite analisar os valores de um dataset inacessível, nem ultrapassa os limites documentados do executor CSV local.

![A recomendação apresentada em inglês, com metadados e notas no idioma original.](images/research91-92/08-english.png)

![Recomendação e decisão no telemóvel.](images/research91-92/09-assistencia-mobile.png)

## Verificação

A validação cobre migrações sem diferenças para os modelos, isolamento entre sessões, persistência de histórico e revisões, rejeição de recibos adulterados, ausência de chamadas a ficheiros ao guardar pesquisas, versões concorrentes, recusa de decisões sobre revisões antigas e retenção de decisões após expiração. A exportação do ZIP é verificada com as revisões incluídas, mantendo reprodução independente.

Na interface, os novos testes verificam pesquisa guardada e repetida, exportação JSON, aceitação sem alteração automática de dados, carregamento de opções, pré-visualização/confirmação, leitura tardia que não sobrepõe gravação, rascunhos, inglês e acessibilidade automatizada. A regressão dos fluxos existentes foi executada separadamente dos novos testes. Os registos finais de validação estão nos comentários das issues e nos respetivos PRs.

O script frontend/scripts/capture-research.mjs produziu nove capturas e verificou histórico e assistência em 320, 393, 768, 1024 e 1440 píxeis, sem deslocamento horizontal da página. O registo verificacao.json identifica a resposta real das APIs e o exemplo sintético. O script remove apenas a coleção e a preparação que ele próprio criou.

Os testes automatizados não substituem ensaio independente por investigadores. A validação com um colega e a entrega ao docente continuam com as pendências anteriores.
