# Issue 61 — Percurso de descoberta, seleção e preparação

## Problema

A página inicial tinha uma identidade visual mais cuidada do que as áreas de trabalho. Faltava orientação entre etapas, feedback das coleções na pesquisa e continuidade ao criar uma coleção a partir de um resultado.

## Implementação

- Percurso partilhado com ligações e indicação da área atual.
- Filtros expansíveis, contagem e aviso de critérios por aplicar.
- Cartões com ações juntas, formatos/extensões e dimensões separadas por fonte.
- Escolha pendente em memória, seguida de confirmação explícita após criar uma coleção.
- Estados vazios, carregamento e mensagens de sucesso/erro com semântica acessível.
- Perfil com métricas e próximo passo baseado no estado confirmado.
- Layout adaptável e movimento reduzido; nenhuma nova dependência.

Branch: `issue/61-percurso-datasets`. A versão anterior e o globo foram preservados.

## Evidências

A visita guiada está em [visita-percurso.md](../visita-percurso.md). Os testes novos usam respostas controladas para verificar a continuidade da escolha e os metadados por fonte; as capturas da visita usam a instalação Docker sem respostas simuladas.

A execução inicial da suite teve 60 aprovações e quatro falhas: duas por um seletor ambíguo no teste novo e duas por deslocação do contentor animado durante o histórico. O seletor foi delimitado ao cartão e a animação do contentor das páginas de trabalho foi retirada. As verificações dirigidas de ambos os casos passaram nos dois perfis. Uma execução intermédia excedeu o limite de criação de sessões do backend; a proteção foi mantida e o serviço local reiniciado para concluir a validação.

TypeScript e build Docker aprovados; cinco testes unitários aprovados. Pesquisa, coleções, comparação, preparação, limpeza, divisão, anotação, exportação e navegação são cobertas pela suite existente. As verificações finais e a integração ficam registadas na issue e no Pull Request.

## Limites

O ensaio com colegas ainda não foi realizado. As issues de validação humana anteriores continuam pendentes. A aplicação corre localmente; esta entrega não publica um serviço na internet. A extensão do ficheiro não prova o seu conteúdo e a ausência de licença não autoriza a utilização.
