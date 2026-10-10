# ADS Project — As ferramentas, de perto

Visita às melhorias das issues 77 a 80, preparada em 10 de outubro de 2026. A versão de demonstração corre localmente em Docker, em http://127.0.0.1:5180.

## 1. Pesquisar e escolher

Os cartões apresentam primeiro o título, a licença e as condições de acesso. A descrição dá contexto sem ocupar o cartão inteiro. Os ficheiros mantêm a indicação da fonte, e os identificadores ficam num detalhe que se pode abrir. O botão Ver ficha tem espaço próprio junto às ações da coleção.

Para experimentar: pesquise por climate, compare as condições de dois resultados e abra uma ficha. Uma licença ausente continua a aparecer como desconhecida; o site não presume autorização de utilização.

![Resultados reais da pesquisa climate, obtidos nas APIs OpenAIRE e Zenodo.](images/ferramentas77-80/01-pesquisa.png)

## 2. Compreender um dataset

A ficha começa pelo contexto e pelas condições de utilização. Cada fonte tem a sua secção, com ficheiros e relações científicas. Uma descrição extensa pode ser expandida. Os identificadores técnicos continuam disponíveis no final.

Os metadados já disponíveis aparecem enquanto a consulta atualiza cada fonte. Se a atualização falhar, a ficha conserva esses valores e informa o utilizador. Títulos e descrições científicos permanecem no idioma da fonte.

![Ficha de um dataset real, com contexto, licença, ficheiros e relações organizados por fonte.](images/ferramentas77-80/02-ficha.png)

![A mesma ficha num ecrã de 393 píxeis de largura.](images/ferramentas77-80/03-ficha-mobile.png)

## 3. Comparar com uma pergunta em mente

A comparação dá prioridade à licença, acesso, formato e ficheiros. Os campos diferentes recebem a indicação Difere, além do destaque de cor. Mostrar apenas diferenças reduz a tabela sem retirar a proveniência.

O número apresentado conta campos com valores diferentes, não a qualidade dos datasets. Valores iguais em fontes distintas podem coincidir; quando ambos os datasets têm a mesma fonte, diferenças nessa fonte também são detetadas. Isto evita esconder, por exemplo, licenças trocadas entre OpenAIRE e Zenodo.

Para experimentar: guarde dois datasets na mesma coleção, selecione ambos e abra a comparação. Ative o filtro e volte a desativá-lo. Em telemóvel, a tabela desloca-se horizontalmente dentro da sua área.

![Comparação de dois registos reais, com valores desconhecidos conservados.](images/ferramentas77-80/04-comparacao.png)

![A comparação filtrada mostra apenas diferenças e a proveniência.](images/ferramentas77-80/05-diferencas.png)

## 4. Preparar sem perder o ponto onde se está

O resumo mostra seis etapas: Importar, Inspecionar, Limpar, Dividir, Documentar e Exportar. Recomenda o próximo passo e apresenta as revisões guardadas. Ter um perfil disponível não significa que alguém já o inspecionou.

Uma nova divisão exige rever a anotação anterior, mesmo quando a tarefa e o alvo não mudam. A exportação só aparece como descarregada nesta visita depois de um download bem-sucedido. Alterações por guardar não contam como etapas concluídas, e os formulários permanecem montados para conservar os rascunhos durante a navegação.

As capturas desta secção usam exemplo_demonstracao.csv: 30 linhas sintéticas, criadas apenas para mostrar o fluxo. Não representam uma investigação nem validam um modelo.

![Resumo da preparação, com limpeza, divisão e anotação guardadas.](images/ferramentas77-80/06-preparacao.png)

![Resumo da preparação em telemóvel.](images/ferramentas77-80/07-preparacao-mobile.png)

## Verificação e limites

- TypeScript, build de produção em Docker e 11 testes unitários aprovados.
- A execução inicial da suíte de navegador teve 88 testes aprovados em 90; os problemas de contraste identificados foram corrigidos. Após os ajustes funcionais, os testes de comparação, percurso completo, exportação e acessibilidade passaram nos perfis de computador e telemóvel.
- A regressão de exportação verifica download real do ZIP, mudança de idioma e revisão da anotação após uma nova divisão. Um teste da ficha verifica que os metadados disponíveis aparecem antes de uma resposta remota atrasada.
- As imagens de pesquisa, ficha e comparação usam respostas reais das APIs, incluindo a cache normal da aplicação. Não usam respostas simuladas. O script remove apenas a coleção e a preparação que criou para esta visita.
- Foram verificadas 20 combinações de fluxo e largura (320, 393, 768, 1024 e 1440 píxeis). Tabelas e navegação têm contenção visual, e nomes extensos de ficheiros quebram linha. As larguras e os estados observados ficam registados em images/ferramentas77-80/verificacao.json. As capturas podem ser reproduzidas com node scripts/capture-tools.mjs, a partir de frontend, com o Docker em execução.
- A validação com um colega continua por fazer. Estas melhorias não substituem esse ensaio, nem garantem uma classificação sem conhecer os critérios do docente.

Branches: issue/77-ficha-dataset, issue/78-cartoes-pesquisa, issue/79-comparacao-diferencas e issue/80-preparacao-guiada. Os pedidos de revisão estão encadeados para cada issue mostrar a sua alteração.
