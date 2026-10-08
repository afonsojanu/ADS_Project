# Issue #22 — Importação e perfil de CSV

É possível importar um CSV local ou escolher uma distribuição pública na ficha Zenodo. Antes da importação, a interface apresenta licença/condições conhecidas e pede ao utilizador confirmação da autorização. Uma licença ausente continua desconhecida; a confirmação é uma declaração do utilizador, não uma validação jurídica.

## Entrada e perfil

O upload local lê o corpo por blocos, com limite aplicado antes da análise. São suportados UTF-8 com/sem BOM e separadores explícitos de vírgula, ponto e vírgula ou tabulação. CSVs vazios, cabeçalhos ausentes/repetidos, linhas inconsistentes, aspas malformadas, conteúdo binário e campos acima de 64 KiB têm erros úteis.

Limites por defeito: 20 MiB, 50 000 linhas, 128 colunas e 1 000 000 de células. O perfil mostra contagens, tipos inferidos, valores vazios, valores distintos e linhas duplicadas. A amostra tem até 20 linhas e 160 caracteres por célula; qualquer abreviação é identificada. Só campos vazios são tratados como ausentes; espaços, NA e outros tokens são preservados. Números não finitos são mantidos como texto. Os tipos inferidos não substituem um schema da fonte.

## Original, acesso e retenção

O original é guardado sem transformação em BYTEA PostgreSQL, separado dos metadados, com UUID do servidor e SHA-256. A mudança face ao volume inicialmente proposto está justificada no ADR 004: para estes ficheiros pequenos, permite transações e eliminação sem construir caminhos a partir de nomes enviados pelo utilizador.

Há 10 preparações ativas por sessão, quota global de 512 MiB de conteúdo e limite de 5 000 registos. Dois pedidos de importação podem ser processados em simultâneo por processo. O controlo de quotas é transacional. A sessão é revalidada após a importação, antes da gravação. Cada consulta, descarga e eliminação verifica propriedade.

Conteúdo e amostras expiram após 24 horas por defeito. A limpeza corre a cada 15 minutos e antes de uma nova gravação; downloads ficam imediatamente bloqueados ao ultrapassar a validade. Operação, perfil sem amostra, checksum e proveniência continuam consultáveis com estado expirado, até à expiração da sessão. A eliminação explícita remove o registo e os ficheiros. Registos de sessões já inválidas também são removidos na limpeza.

## Download Zenodo

O backend volta a consultar o registo e verifica acesso aberto, nome do ficheiro e ligação fornecida pela fonte. Aceita apenas HTTPS em `zenodo.org`, sem credenciais, porta alternativa, query ou fragmento, nos padrões públicos observados de ficheiros `/api/records/{id}/files/{name}/content` e `/api/files/{uuid}/{name}`. Não recebe URLs livres do navegador nem segue redirecionamentos. Aplica limites durante o download, timeout total e tratamento de quotas externas. MD5/SHA-256 declarados são verificados antes de conservar o conteúdo; ausência ou algoritmo sem suporte não são apresentados como verificação concluída.

Os padrões são observados nos registos consultados, não anunciados como uma garantia universal da API. Outros formatos e fontes de ficheiros não são importados nesta etapa.

## Evidência

Foi importado o `data.csv` do Zenodo `23077368`: 392 118 bytes, 12 474 linhas e três colunas. `reservoir` tem 66 valores distintos, `month_end` 189 e `storage_ml` 120 campos vazios. Não há linhas duplicadas. Checksum da fonte verificado; SHA-256 do original: `7b227b23f706b08531c54903c4e2c2a6ca6f00270c0d4cb2c6420aa8edfe41a8`.

Testes de PostgreSQL verificam original byte a byte, isolamento, expiração, proveniência conservada e download controlado. Testes CSV cobrem forma, encoding, tipos, vazios, duplicados e limites. Percursos desktop/mobile verificam importação, perfil, download sem alterações, recuperação após recarregar, sessão distinta, eliminação e correção de um CSV vazio.

Ver [visita guiada do perfil](../visita-perfil-csv.md). Branch: `issue/22-importacao-perfil-csv`.
