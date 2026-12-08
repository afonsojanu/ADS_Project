# Manual de utilização

## Navegação

O início apresenta o projeto e o mapa ilustrativo. As ferramentas têm páginas próprias: `/pesquisa`, `/colecoes`, `/preparacao` e `/repositorios`; `/sobre` explica o projeto e as fontes. No telemóvel, abrir o menu no canto superior direito.

Mudar de página pelo menu conserva os formulários, resultados e fichas já abertos durante essa visita. O botão Voltar do navegador recupera também a posição de leitura. Atualizar a página volta a carregar as coleções e preparações guardadas na sessão; rascunhos e critérios de pesquisa ainda não guardados não sobrevivem a esse recarregamento.

O globo do início é uma ilustração, não representa tráfego ou métricas dos serviços. Pode pausar o movimento; a preferência de movimento reduzido do dispositivo é respeitada.

## Descobrir e escolher

Pesquisar um tema, escolher a fonte e combinar os filtros disponíveis. Licença específica e formato só são suportados pelo Zenodo nesta integração; a aplicação indica essa condição. **Páginas carregadas** reúne por identificador os registos das páginas consultadas nesta sessão, conservando as origens e assinalando títulos iguais sem os fundir. Pode voltar à **Página atual**. Este índice cobre até 20 páginas recentes e não representa o total global sem duplicados; os totais apresentados pertencem a cada fonte. Quando uma fonte falha, os resultados da outra continuam visíveis.

A triagem acima do índice organiza até três referências da vista selecionada pelos critérios escolhidos de acesso, licença e formato. Mostra a evidência declarada, os dados por confirmar e as incompatibilidades explícitas. O objetivo do estudo é apresentado como contexto; a aplicação não infere a pertinência científica nem escolhe automaticamente um dataset para treino.

Abrir Ver ficha para consultar descrição, autores, DOI/versão, licença, distribuições e origem. Metadados públicos não implicam autorização para descarregar ou reutilizar os dados. Relações mostram o tipo, direção e fonte declarados; não são deduzidas da semelhança entre títulos. Nas fichas OpenAIRE, Consultar relações no OpenAIRE pesquisa ligações científicas no ScholeXplorer nas duas direções. O resultado é consultado em separado e não altera o snapshot guardado; totais, falhas e resultados parciais ficam explícitos.

O mapa das relações mostra apenas ligações recebidas da fonte e permite selecionar um ponto para ler o identificador, a direção e a proveniência. A lista detalhada continua abaixo. No telemóvel, os pontos são apresentados numa sequência vertical.

Criar uma coleção, guardar referências e selecionar entre dois e quatro datasets para comparar. A ficha guardada é um snapshot identificado como tal. Na biblioteca, marque cada referência como candidata, por avaliar ou excluída; a exclusão exige um motivo. É possível filtrar candidatos na comparação e exportar o registo das decisões em texto, sem incluir ficheiros. As coleções pertencem à sessão do navegador ou à conta autenticada; contas podem receber convite de leitura para uma coleção, sem acesso aos ficheiros de preparação.

Em **Coleções → Triagem entre pesquisas**, os mesmos critérios são aplicados às referências já guardadas na coleção, mesmo que tenham sido encontradas em páginas de pesquisa diferentes. A ordenação cobre apenas essas referências. Em **Biblioteca**, abra uma referência e escolha **Verificar alterações** para comparar título, DOI, versão, licença, acesso, descrição e ficheiros declarados com a consulta atual a cada fonte. Uma falha da fonte é assinalada; o snapshot guardado não é alterado. Em **Dossiê**, consulte o objetivo, pesquisas e filtros, decisões e preparações ligadas à coleção e exporte o resumo textual. O dossiê não contém o conteúdo dos datasets.

## Preparar CSV ou TSV

Pode começar pela biblioteca: abra uma referência guardada, consulte os ficheiros declarados pelo Zenodo e escolha um CSV ou TSV público elegível. Nesse percurso, a preparação conserva a associação à coleção e ao dataset. Também pode começar diretamente com um ficheiro local autorizado, sem essa associação.

Escolher um CSV ou TSV local UTF-8 ou uma distribuição pública compatível do Zenodo. Indicar a licença local quando conhecida e confirmar as condições de reutilização. O TSV usa tabulação. O perfil apresenta amostra, dimensões, duplicados, vazios e tipos inferidos. Apenas o campo vazio é ausência; textos como NA e espaços conservam-se.

Na ficha de cada dataset, a secção Ficheiros e preparação indica se a importação direta é possível com os metadados disponíveis, se o tamanho ainda será verificado ou porque o ficheiro não entra neste fluxo. O servidor volta a confirmar o acesso, a ligação e o tamanho antes de processar o ficheiro; o utilizador tem de confirmar que pode tratá-lo.

Ao iniciar a preparação de um CSV ou TSV público do Zenodo a partir de uma referência guardada, a coleção, o objetivo e a decisão acompanham a preparação, incluindo a importação em fila. A API confirma que a referência pertence à coleção do utilizador. Para um ficheiro acima de 20 MiB, **Descarregar plano sem importar o ficheiro** cria um JSON de metadados; **Descarregar ferramenta local** fornece um script para validar e dividir um original obtido com autorização na fonte. O plano não analisa nem descarrega o conteúdo. Esta [via para ficheiros grandes](preparacao-ficheiros-grandes.md) não reproduz a limpeza, anotação ou exportação completas da aplicação.

Na limpeza, escolher colunas, deduplicação e tratamento dos vazios. Pré-visualizar e confirmar. A ordem é seleção de colunas, deduplicação e tratamento dos vazios. O original fica intacto. Alterar a limpeza invalida partições e exige rever as anotações.

Na divisão, indicar alvo e tarefa. Classificação requer pelo menos duas classes e regressão requer números finitos. Escolher aleatório, estratificado, por grupos ou cronológico. Grupos e timestamps iguais nunca atravessam partições; as proporções são aproximadas sobre unidades indivisíveis. Algumas amostras pequenas não permitem três partições válidas e são rejeitadas com erro.

A imputação média/mediana e a normalização aprendem parâmetros apenas no treino e aplicam-nos à validação/teste. Não transformar o alvo. Para séries temporais, avaliar o horizonte de previsão e eventual intervalo de separação; a aplicação não o decide automaticamente.

## Documentar e exportar

Preencher finalidade, autoria, limitações e enviesamentos, confirmar tipo/papel/significado das colunas e, em classificação, os significados de todas as classes. Guardar uma versão. Autoria das anotações não substitui autoria da publicação. Após alterar a limpeza ou divisão, rever e guardar uma nova anotação.

Validar e descarregar o ZIP. Contém original, limpeza, treino/validação/teste, índices das linhas, dicionário, relatório, proveniência, licença, Croissant e DCAT. Erros impedem exportação; avisos ficam no pacote. A reprodução usa a versão major/minor de Python indicada no relatório e compara o original e os CSV preparados com os SHA-256 esperados, além dos índices e relatório da divisão.

O leitor CSV do SDK Croissant pode inferir NA como ausente ou alterar a interpretação de números. Para consumo num treino, definir explicitamente tipos e política de ausentes. A validação de descrição não prova a qualidade científica do dataset.

## Recuperar e eliminar

Reabrir no mesmo navegador enquanto a sessão existe. Preparações expiradas conservam contagens, operações e proveniência, mas já não oferecem os ficheiros ou amostras. Eliminar a preparação remove os seus conteúdos e versões de anotação; eliminar uma coleção não elimina datasets de outras coleções.

## Orientação do percurso

Nas páginas Pesquisa, Coleções e Preparação, o percurso Descobrir → Escolher → Preparar liga as áreas de trabalho. Na pesquisa, expanda “Refinar a pesquisa” para usar os filtros; alterações só produzem novos resultados após selecionar “Pesquisar datasets”.

Se escolher um dataset antes de criar uma coleção, a aplicação conserva essa escolha enquanto navega. Crie a coleção e confirme “Guardar este dataset”. Recarregar a página perde essa escolha pendente. Consulte a [visita guiada do percurso](visita-percurso.md) para capturas e o roteiro de ensaio com colegas.

## Páginas de trabalho

Na Pesquisa, as sugestões de temas iniciam uma consulta com a fonte e filtros atuais. Nas Coleções, pode escolher a coleção pelos cartões ou pelo seletor; as opções de renomear e eliminar ficam depois dos datasets e da comparação.

Na Preparação, “Ver preparação atual” leva ao perfil do ficheiro da sessão. A barra de etapas pode ser deslocada horizontalmente no telemóvel. Nos Repositórios, voltar de uma ficha conserva a lista e recupera o foco no cartão; “Tentar novamente” repete uma consulta que falhou. Consulte a [visita guiada das quatro páginas](issues/65-paginas-trabalho.md).

## Pesquisas guardadas e assistência na preparação

Na página de pesquisa, Guardar pesquisa conserva os critérios aplicados e o índice da página devolvida, na coleção escolhida. Não guarda os campos entretanto editados e ainda por aplicar, nem descarrega ficheiros. Se ainda não houver coleção, crie uma e confirme a gravação. O recibo é válido por uma hora e até a API reiniciar; depois disso, repita a pesquisa antes de guardar.

Na coleção, abra Histórico de pesquisas para consultar referências, exportar o índice JSON, repetir a pesquisa ou retirar um registo. Repetir consulta as fontes novamente e pode produzir resultados diferentes; o índice histórico fica intacto.

Na preparação, o painel Preparação assistida permite indicar a tarefa/alvo, pedir recomendações, examinar a evidência e registar aceitação, rejeição ou adiamento. Usar opções sugeridas apenas configura o formulário: pré-visualize e confirme a limpeza para executar. Quando a preparação muda, atualize o diagnóstico; decisões antigas permanecem no histórico. Exportar plano JSON não inclui dados e não executa operações.

[Visita das novas ferramentas](visita-investigacao.md) e [fundamentação e limites](estrategia-preparacao.md).
