# Guião da demonstração

Execução local com Docker · duração sugerida: 10–12 minutos

## Preparar antes da aula

Arrancar Docker e executar docker compose up --build -d --wait. Para mostrar a análise local, iniciar também o Ollama e confirmar que `qwen3:4b-instruct` foi descarregado antes da apresentação. Abrir http://127.0.0.1:5180, confirmar serviço disponível e ter a pasta demo e o ZIP preparado acessíveis. Conservar relatório/manual e capturas na pasta Downloads/ADS. O primeiro build e a descarga do modelo exigem Internet; fazer ambos antes da aula.

## 1. Explicar o problema — 1 minuto

O objetivo é ligar descoberta de dados de ciência aberta a uma preparação documentada para treino. Identificar as três integrações: OpenAIRE Graph para metadados, Zenodo para registos/distribuições e re3data para repositórios. A aplicação prepara dados; não treina nem certifica modelos.

## 2. Descobrir e avaliar — 3 minutos

Pesquisar climate, mostrar as fontes, filtros e totais por fonte. Explicar que a mesma página pode conter identidades agregadas e que uma fonte indisponível não elimina os resultados da outra. Mostrar uma ficha com DOI, versão, licença e origem. Consultar o catálogo re3data.

Criar uma coleção, guardar duas opções e comparar. Mostrar um campo desconhecido ou conflito sem o preencher artificialmente. No Zenodo 23077368, mostrar uma relação declarada e seguir a sua origem. Numa ficha OpenAIRE, carregar em Consultar relações no OpenAIRE. Mostrar a direção, fornecedor e totais; explicar que uma consulta parcial não representa o grafo completo.

Se o modelo local estiver disponível, na comparação indicar um objetivo concreto e carregar em Analisar seleção. Mostrar os critérios e as perguntas sugeridos pela IA. Os valores da ficha vêm dos metadados guardados, não de uma descrição livre do modelo. Se o Ollama não estiver ativo, mostrar a comparação normal e explicar que a assistência é opcional.

## 3. Preparar o exemplo real — 4 minutos

Usar o dataset Monthly water storage levels Victoria, Zenodo 23077368. Se a fonte estiver disponível, abrir a ficha e importar data.csv; se falhar, importar demo/victoria-water-storage.csv localmente e declarar CC BY 4.0, indicando a origem documentada.

O perfil deve apresentar 12 474 linhas, três colunas e 120 valores vazios de storage_ml. Na limpeza, manter colunas e retirar linhas com campos vazios; pré-visualizar e confirmar. Ficam 12 354 linhas, com original preservado.

Na divisão, escolher alvo storage_ml, regressão e método cronológico por month_end, 70/15/15 e semente registada. Mostrar as partições 8 592 / 1 848 / 1 914. As percentagens são aproximadas porque timestamps iguais são unidades indivisíveis. Explicar o ajuste de parâmetros só no treino e o facto de um horizonte de previsão exigir avaliação adicional.

Preencher finalidade, autoria, limitações e enviesamentos; documentar reservoir como grupo, month_end como data/tempo e storage_ml como medição em ML/alvo. Guardar uma versão. A documentação local não altera a autoria ou licença da publicação.

## 4. Normas e reprodução — 2 minutos

Validar e descarregar o pacote. Mostrar os CSV, dictionary.json, report.json, croissant.json, dcat.ttl e validation.json. Os avisos sobre publicação/citação do dataset preparado são conservados. A validação Croissant lê as três partições, mas a inferência CSV do SDK não garante equivalência literal de cada valor. DCAT é mapeamento RDF verificado; FAIR é orientação.

Mostrar a reprodução já verificada, ou executar python reproduce.py com o Python major/minor indicado no relatório. Compara original e CSV preparados, índices e relatório, sem sobrescrever o original.

## 5. Arquitetura e conclusão — 1–2 minutos

Mostrar o diagrama: React/TypeScript, FastAPI, PostgreSQL e adaptadores externos. Explicar a escolha de monólito modular e conteúdo temporário BYTEA para confirmação atómica. Referir revisões, privacidade da sessão, expiração e a prova de instalação/backup.

Mostrar a matriz de requisitos e os resultados de testes. Deixar explícitas as limitações de formato, sessão local, fontes e avaliação científica. O ensaio com um colega e execução independente do README ainda aguardam o grupo; não os apresentar como concluídos.

## Se a Internet falhar

Não repetir consultas continuamente. Explicar o estado parcial/indisponível e usar o CSV local, a proveniência e as capturas das consultas reais. O pipeline e a validação/exportação funcionam localmente. Não chamar às capturas uma consulta atual.

## Distribuir intervenções

Sugestão ajustável: uma pessoa apresenta descoberta/metadados; outra faz a preparação; outra explica arquitetura/normas/verificação. Se houver um só apresentador, manter a mesma ordem. O grupo confirma os nomes e ensaia a transição; não foram atribuídas intervenções reais nesta sessão.

## Entrega

A tag v1.0.0 identifica a demonstração. A pasta Downloads/ADS reúne relatório, manual, guião/apresentação PDF, código arquivado, exemplo local e pacote real exportado. Não há plataforma ou instruções de submissão fornecidas; a indicação atual é apresentar a funcionar. Não existe confirmação de submissão ou avaliação do docente a registar.
