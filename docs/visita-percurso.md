# Descobrir, escolher e preparar

Esta revisão mantém o globo da página inicial e aproxima as páginas de trabalho da mesma identidade visual. A demonstração continua local em http://127.0.0.1:5180.

## Pesquisa com menos ruído

O campo de pesquisa e a escolha da fonte aparecem primeiro. Os filtros ficam numa secção expansível com uma contagem; alterar um critério avisa que é necessário pesquisar novamente. Os resultados continuam a indicar os critérios efetivamente aplicados.

![Pesquisa e orientação do percurso](images/percurso/01-pesquisa.png)

Os cartões juntam a consulta da ficha e a ação de guardar. Apresentam formatos declarados ou extensões reconhecidas, identificadas como provenientes do nome do ficheiro. Isso não valida o conteúdo. As dimensões são apresentadas por fonte, sem somar cópias potencialmente repetidas. Informação ausente e conflitos continuam explícitos. Não se atribui uma classificação automática de adequação ao treino.

## Uma seleção que acompanha a navegação

Ao escolher “Criar uma coleção para guardar este dataset”, a escolha acompanha a passagem para Coleções. Depois de criar a coleção, o utilizador confirma “Guardar este dataset”. Não há gravação automática. Pode cancelar a escolha. A escolha pendente e os rascunhos existem apenas em memória e perdem-se ao recarregar a página; as coleções guardadas mantêm a política de sessão já documentada.

![Página de coleções](images/percurso/02-colecoes.png)

A pesquisa mostra a coleção ativa e o resultado das operações, incluindo erros. As coleções vazias explicam o que fazer; uma coleção com menos de dois datasets indica o que falta para comparar.

## Preparação com contexto

O percurso Descobrir → Escolher → Preparar aparece nas três páginas. A preparação apresenta uma área de escolha do ficheiro, métricas do perfil e uma recomendação do próximo passo baseada no estado confirmado: limpar, dividir ou documentar. A recomendação não substitui as decisões do utilizador. As etapas e os controlos existentes continuam disponíveis.

![Entrada da preparação](images/percurso/03-preparacao.png)

![Perfil de um CSV de demonstração](images/percurso/04-perfil.png)

O ficheiro sintético desta captura contém quatro linhas, três colunas, um duplicado e um valor em falta. Não representa um resultado de uma fonte externa nem um ensaio realizado por um colega.

## Movimento e telemóvel

Os cartões respondem à interação e as operações têm feedback visual. A pesquisa mostra um indicador e cartões de carregamento enquanto aguarda as fontes. O movimento adicional respeita a preferência por movimento reduzido. O globo mantém os seus controlos de pausa. As páginas de trabalho evitam animar o contentor completo para manter a posição do histórico estável.

![Pesquisa em telemóvel](images/percurso/05-mobile.png)

As capturas são da aplicação Docker real, sem respostas simuladas. O registo `images/percurso/verificacao.json` inclui 15 verificações: três páginas em larguras de 320, 393, 768, 1024 e 1440 píxeis, sem deslocamento horizontal nem erros JavaScript.

## Ensaio com um colega — por realizar

Este roteiro está preparado; a validação humana continua pendente. Usar um navegador separado e registar o dispositivo, a duração e as dificuldades, sem orientar a pessoa durante cada tarefa.

1. Encontrar datasets sobre um tema escolhido pelo colega e identificar a fonte e a licença de um resultado.
2. Escolher um dataset sem ter uma coleção. Criar uma coleção e confirmar a gravação. Voltar à pesquisa e guardar uma segunda alternativa.
3. Comparar os dois datasets e explicar uma diferença relevante. Identificar informação ausente sem a assumir como favorável.
4. Escolher um CSV público autorizado ou usar o CSV de demonstração. Importar, explicar o perfil e confirmar uma limpeza.
5. Definir uma divisão adequada, documentar o dataset, validar e descarregar o pacote. Explicar onde estão o original e a proveniência.
6. Repetir a navegação básica num telemóvel ou apenas com teclado.

Para cada tarefa, anotar: concluída sem ajuda / concluída com ajuda / não concluída; dificuldade observada; frase do colega; melhoria sugerida. Registar também se percebeu os limites de licença, retenção e sessão. Só encerrar o ensaio depois de alguém o executar e registar os resultados.
