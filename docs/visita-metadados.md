# Visita guiada — Filtros e ficha do dataset

As issues #16 e #17 acrescentam filtros globais e uma ficha dentro da aplicação. As capturas usam consultas reais ao Zenodo em 8 de outubro de 2026. A reprodução está em `frontend/scripts/capture-metadata.mjs`; os identificadores e contexto estão em `docs/images/metadados/capturas.json`.

## 1. Refinar a pesquisa antes da paginação

Pesquisar `climate`, escolher Zenodo, acesso “Aberto”, licença “CC BY 4.0” e formato “CSV”. Submeter a pesquisa. A lista identifica os critérios usados; a fonte recebeu os filtros antes de devolver a página. Na captura, a fonte declarava 2 640 resultados, dos quais a aplicação apresentou 12 na primeira página.

![Pesquisa real com filtros de fonte, acesso, licença e CSV](images/metadados/01-filtros-reais.png)

OpenAIRE também suporta tema, acesso e ordenação, verificados com consulta real. Licença específica e formato são disponibilizados apenas para Zenodo, conforme capacidades documentadas. A ordenação é aplicada em cada fonte; não é um ranking global. Metadados desconhecidos podem não corresponder a um filtro, e extensão CSV não garante qualidade ou adequação a treino.

“Limpar filtros” limpa os critérios do formulário para a próxima pesquisa. Enquanto se percorrem os resultados existentes, os critérios submetidos continuam conservados e visíveis.

## 2. Abrir a ficha

No resultado “Monthly water storage levels, Victoria”, escolher “Ver ficha”. A aplicação consulta novamente o registo `23077368` e mostra a origem, descrição completa, DOI, versão, autoria e temas. Cada fonte tem o seu bloco para permitir conferir diferenças. “Voltar aos resultados” conserva a pesquisa e recupera o foco do botão que abriu a ficha.

![Ficha real do dataset Zenodo com metadados e proveniência](images/metadados/02-ficha-real.png)

## 3. Conferir licença e distribuições

A ficha apresenta licença `cc-by-4.0`, acesso declarado e ficheiros com nome, tamanho e checksum. Só disponibiliza ligação de ficheiro para distribuições declaradas abertas. Os ficheiros continuam na origem; a importação e preparação têm issues próprias.

![Distribuições reais declaradas pelo Zenodo](images/metadados/03-distribuicoes-reais.png)

## 4. Consultar no telemóvel

A captura seguinte é uma ficha real em emulação Pixel 7. Foram verificados layout sem deslocamento horizontal, abertura e regresso aos resultados. O ensaio com um colega e a revisão de acessibilidade de todo o percurso continuam previstos na issue #18.

![Ficha real num ecrã móvel emulado](images/metadados/04-ficha-mobile.png)

## Verificações

Os testes verificam filtros globais, escape de texto, isolamento da cache por critérios, restrições das fontes, paginação, campos ausentes, links seguros, ficheiro restrito, foco e recuperação quando a ficha não pode ser atualizada. Se isso acontecer, a interface identifica que conserva os metadados da pesquisa. As capturas desta visita não usam respostas simuladas.

Registos detalhados: [issue #16](issues/16-filtros-ordenacao.md) e [issue #17](issues/17-ficha-dataset.md).
