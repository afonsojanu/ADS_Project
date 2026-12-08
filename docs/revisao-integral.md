# Revisão integral da aplicação

Esta lista fecha o âmbito da revisão de dezembro de 2026. Foi construída a partir do código em `main`, dos testes e das páginas inicial, pesquisa, coleções e preparação abertas a 1440 × 900. Cada linha tem uma condição de conclusão observável.

| Área | Melhoria | Condição de conclusão |
| --- | --- | --- |
| Biblioteca | Filtrar referências de todas as coleções por fonte, licença, acesso e decisão; ordenar e manter pesquisa textual | Filtros combináveis, paginação estável e resultado coerente com os metadados importados |
| Pesquisas guardadas | Mostrar valor anterior e atual dos campos alterados, com fonte e data da consulta | Verificação parcial distingue ausência de indisponibilidade e não altera o índice original |
| IA da coleção | Permitir perguntas que examinem a coleção inteira sem confundir contagens com interpretação do modelo | Alcance e referências efetivamente examinadas visíveis; respostas sem suporte recusadas |
| Preparação | Escolher no próprio ecrã uma referência guardada com CSV público elegível | Entrada conserva o contexto da coleção e exige confirmação dos direitos antes de importar |
| Arquivo | Exportar uma coleção válida mesmo quando o JSON excede 16 MB | Formato portável com limites de segurança, importação compatível e histórico completo |
| Partilha | Confirmar que o histórico partilhado cobre o limite completo por coleção | O limite existente é de 30 pesquisas e a vista partilhada já devolve 30; teste de isolamento entre contas |
| Desempenho | Carregar páginas pesadas apenas quando abertas | Bundle inicial menor e navegação sem regressão |
| Design | Aplicar uma linguagem visual única em desktop e mobile | Hierarquia, espaçamento, cor, tipografia, estados vazios e foco revistos nas páginas principais |
| Verificação | Exercitar os novos percursos e atualizar o manual | Testes de API, interface e navegador aprovados; documentação corresponde ao comportamento |

## Direção visual

- **Produto:** índice de datasets para investigadores que precisam justificar origem, comparação e preparação.
- **Caráter:** rigoroso, acessível, concentrado.
- **Mundo:** fichas bibliográficas, cadernos de laboratório e proveniência científica.
- **Momentos:** o mapa de fontes na entrada e a leitura de alterações documentadas nas coleções.
- **Assinatura:** uma linha de proveniência discreta que liga fonte, referência e decisão quando essa relação é apresentada.

Paleta de trabalho: papel frio `#F7FAFA`, superfície `#FFFFFF`, tinta `#17323D`, texto secundário `#526A72`, linha `#D8E4E6`, acento `#087F78`. Instrument Sans continua a ser a família de interface. O acento identifica ações e evidência; estados de risco usam cores sem substituir texto.

## Auditoria visual inicial

- As páginas internas usam títulos muito pesados e grandes para uma ferramenta de consulta; a ficha e os dados ficam visualmente secundários.
- Há etiquetas em maiúsculas com espaçamento amplo nas coleções, na preparação e na assistência local.
- Pesquisa, coleções e preparação acumulam caixas de fundo e contorno semelhantes; o agrupamento do trabalho torna-se pouco claro.
- A preparação ainda mostra tons violeta em controlos enquanto a identidade principal usa tinta azul e verde água.
- O estado vazio das coleções repete a criação acima e abaixo, com uma sequência numerada que ocupa demasiado espaço antes de existir conteúdo.
- Os mesmos elementos têm raios, alturas e espaçamentos diferentes entre áreas.
- O mapa inicial comunica fontes reais e já é o principal momento visual; deve ser afinado, não substituído por uma ilustração genérica.

A revisão visual segue a metodologia [Unslop](https://github.com/heydamir/unslop), de Damir Sokolovsky, CC BY 4.0. As regras do projeto e os pedidos do utilizador prevalecem quando diferem da skill; por exemplo, a animação contínua do diagrama foi pedida expressamente.
