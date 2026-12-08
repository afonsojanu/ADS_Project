# Requisitos e critérios de aceitação

Versão inicial baseada no âmbito registado em [ambito.md](ambito.md). Os limites mensuráveis abaixo são metas de engenharia do projeto, a validar em testes; não são resultados já obtidos.

## Funcionalidades e rastreabilidade

| ID | Requisito / parte do enunciado | Aceitação verificável | Issues |
| --- | --- | --- | --- |
| RF01 | Descobrir datasets no ecossistema | Pesquisa real retorna datasets OpenAIRE e Zenodo com origem; re3data permite consultar um repositório. | #11–#15 |
| RF02 | Navegar metadados | Ficha apresenta campos disponíveis, origem, versão e links; desconhecido é distinto de não aplicável. | #17 |
| RF03 | Filtrar | Filtros combináveis, removíveis e consistentes entre páginas; indicar filtros locais e limitações. | #16 |
| RF04 | Selecionar | Coleção pode ser criada, editada e recuperada; não duplica a mesma referência; respeita isolamento. | #19 |
| RF05 | Comparar | Pelo menos dois datasets comparados; valores iguais aos das fichas e ausência explícita. | #20 |
| RF06 | Relacionar | Uma relação real com fonte/tipo/identificador navegável; estado vazio sem ligações inventadas. | #21 |
| RF07 | Inspecionar dados | CSV aceite dentro dos limites mostra amostra, tipos, contagens, faltas e duplicados; inválidos rejeitados. | #22 |
| RF08 | Preparar | Operações confirmadas pelo utilizador e registadas; original preservado; resultado reproduzível. | #23 |
| RF09 | Dividir para treino | Proporções somam 1; partições disjuntas; semente registada; parâmetros aprendidos só no treino. | #24 |
| RF10 | Anotar | Dicionário e rótulos editáveis, com autoria, origem e tarefa; distinguir anotação local de metadados da fonte. | #25 |
| RF11 | Suportar normas | Descrição Croissant validada; mapeamento DCAT documentado; limitações da conformidade explícitas. | #26 |
| RF12 | Exportar | Pacote contém partições, relatório, dicionário, licença/proveniência e metadados ligados a ficheiros existentes. | #26 |

## Qualidade

| ID | Meta | Como medir | Issues |
| --- | --- | --- | --- |
| RQ01 | Pesquisa com cache ≤ 1 s no percentil 95; consulta externa termina ou reporta falha em ≤ 15 s | 30 consultas locais, 5 utilizadores simultâneos, resultados até 20 por fonte; guardar máquina/versão e tempos. | #28 |
| RQ02 | Perfil CSV ≤ 10 s para 20 MiB / até 100 colunas num ambiente com 2 CPU e 4 GiB | Três execuções sem cache com ficheiro sintético identificado e checksum. | #22, #28 |
| RQ03 | Importações ≤ 20 MiB; temporários expiram em 24 h | Testes de fronteira, relógio controlado e limpeza; limite aplicado antes e durante receção/download. | #27 |
| RQ04 | Falha de uma fonte mantém resultados das outras | Simular timeout, 429 e 500; resposta identifica fonte indisponível sem fingir lista completa. | #14, #28 |
| RQ05 | Sem fuga entre partições | Testes com grupos/classes/dados que revelam aprendizagem global; casos não suportados bloqueados. | #24, #29 |
| RQ06 | Navegação por teclado e largura 360–1440 px | Percurso principal sem rato; foco visível, nomes acessíveis e sem bloqueios/overflow de página. | #18, #29 |
| RQ07 | Isolamento e proteção de ficheiros | Testar acesso cruzado, SSRF, caminhos, tamanhos e segredos; sem dados pessoais nas fixtures. | #27 |
| RQ08 | Instalação reproduzível | Arranque a partir de checkout limpo com lockfiles, migrações e README; CI sem consultas externas. | #8–#10, #30–#31 |

## Casos de uso

### UC01 — Descobrir e avaliar

Ator: investigador/estudante. Introduz tema → escolhe filtros → percorre resultados → abre ficha → consulta fonte/relações → guarda numa coleção → compara opções. Alternativas: campos ausentes continuam visíveis como desconhecidos; sem resultados permite limpar critérios; fonte indisponível é indicada com resultados parciais. Não exige que o mesmo filtro seja suportado por todas as fontes.

### UC02 — Preparar e documentar

Pré-condição: distribuição acessível ou CSV/TSV local válido com origem declarada. Escolhe ficheiro → confirma condições de reutilização → inspeciona → escolhe colunas/tarefa/rótulos → configura limpeza e divisão → revê operações → exporta. Alternativas: licença ausente exige indicar situação, sem afirmar autorização; ficheiro inválido/maior que limite não entra no percurso completo do servidor; um CSV/TSV grande pode seguir a via local limitada de validação e divisão. Tipos não suportados têm erro útil. Dados temporais/agrupados só são divididos quando o método evita mistura indevida.

### UC03 — Recuperar trabalho

Reabre a sua coleção, consulta preparações e anotações anteriores, exporta de novo enquanto os ficheiros existem. Temporários expirados têm estado explícito; a operação e proveniência podem continuar documentadas sem fingir que os ficheiros estão disponíveis. Uma sessão não vê a coleção de outra.

## Estado da verificação

A [matriz de rastreabilidade](rastreabilidade.md) liga RF01–RF12 e RQ01–RQ08 aos testes, medições e visitas reais. A regressão integrada passou. O ensaio humano de usabilidade e execução por outro membro continua por validar; não é substituído por verificações automáticas.
