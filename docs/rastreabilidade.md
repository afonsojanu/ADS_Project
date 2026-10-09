# Rastreabilidade e evidência integrada

## Funcionalidades

| Requisito | Evidência automática | Evidência real / documentação |
| --- | --- | --- |
| RF01 Descobrir | test_connectors, test_discovery, test_re3data; search/catalogue E2E | Visitas conectores/descoberta; medição climate consulta ambas as fontes sem cache inicial |
| RF02 Metadados | test_connectors; ficha em search.spec | Visita metadados; origem e campos ausentes conservados |
| RF03 Filtrar | test_filters; search.spec | Visita metadados; licença/formato restritos ao Zenodo |
| RF04 Selecionar | test_collections; collections.spec | Visita coleções; sessão privada e recuperação |
| RF05 Comparar | comparison.spec | Visita comparação; valores por fonte e ausência explícita |
| RF06 Relacionar | test_connectors; relations.spec | Visita relações com Zenodo 23077368; integração OpenAIRE assinala falta de suporte |
| RF07 Perfil | test_csv_profile, test_preparations; preparation.spec | Visita perfil; CSV real com 12 474 linhas |
| RF08 Preparar | test_csv_cleaning; cleaning/pipeline.spec | Visita limpeza; original imutável e revisão confirmada |
| RF09 Dividir | test_csv_split; split/pipeline.spec | Visita divisão; grupos/tempo disjuntos e ajuste apenas no treino |
| RF10 Anotar | test_annotations; annotation/pipeline.spec | Visita anotação/usabilidade; versões, autoria e origem separadas |
| RF11 Normas | test_exporting; export/pipeline.spec | Visita exportação; SDK real, avisos e âmbito de validação explícito |
| RF12 Exportar | test_exporting; export/pipeline.spec | ZIP real reproduzido, original e hashes verificados |

## Qualidade

| Requisito | Resultado / limite |
| --- | --- |
| RQ01 Cache e timeout | p95 0,056 s em 30 pesquisas/5 simultâneas; fonte tem prazo máximo de 15 s. Resultados brutos em images/desempenho/pesquisa.json. |
| RQ02 Perfil | 20 MiB/100 colunas, 2 CPU/4 GiB: 1,373 / 0,999 / 1,040 s. CSV sintético identificado por SHA-256. |
| RQ03 Tamanho e prazo | test_preparations/test_security e preparation.spec: limites durante receção, expiração de ficheiros e amostras. Configuração local 20 MiB/24 h. |
| RQ04 Falha parcial | test_connectors/test_discovery/test_resilience; search.spec: timeout, rate limit, 5xx, campos ausentes, cache expirada. |
| RQ05 Sem fuga | test_csv_split: treino apenas, grupos e datas não atravessam partições; alvo vazio/inventado bloqueado. Não fornece garantia científica para qualquer horizonte de previsão. |
| RQ06 Acessibilidade | accessibility/pipeline.spec, axe WCAG e teclado; 52 percursos desktop/mobile sem overflow. Ensaio humano da issue 18 ainda por validar. |
| RQ07 Privacidade | test_security/test_preparations/test_collections/test_exporting: acesso cruzado, URLs, nomes, tamanho, cookies e cache. Sessão anónima local, sem autenticação pública. |
| RQ08 Instalação | CI aplica migrações numa base vazia e arranca Docker; ensaio separado de checkout limpo registado na issue 30. |

## Registo de execução

Regressão integrada local: 102 testes da API/persistência passaram com PostgreSQL dedicado, cinco testes unitários da interface e 52 percursos de navegador passaram. Tipos, build e formatação passaram. Os avisos de descontinuação das bibliotecas são registados; não representam testes ignorados.

Os testes de rotina usam fixtures e respostas controladas, sem consultar serviços externos. As visitas guiadas consultaram as fontes reais; não são a mesma execução do CI. O percurso completo novo importa, limpa, divide, anota, valida e descarrega pela interface, verifica original e recuperação após reload, em desktop/mobile. Axe verifica também os formulários com partições e anotações guardadas.

Croissant valida estrutura e extração com contagens, sem garantir uma leitura CSV semanticamente idêntica em todos os leitores. A reprodução independente compara os bytes de cada resultado. DCAT é mapeamento RDF verificado, FAIR é orientação. A aplicação prepara datasets; não treina nem certifica modelos.

Na versão 1.0.0, o ensaio integrado passou também com ativação/escrita por teclado até à exportação, em desktop/mobile. A escolha de ficheiro usa a API do teste do navegador.

## Melhoria de navegação e apresentação — issue 59

Pedido do utilizador: separar as ferramentas da landing page e evoluir o mapa. Implementação: seis páginas com URLs próprios, menu responsivo, preservação do estado durante a visita, histórico e globo ilustrativo animado com pausa. Evidência: `frontend/e2e/navigation.spec.ts`, `home.spec.ts`, `accessibility.spec.ts` e `pipeline.spec.ts`, além de `docs/images/experiencia/verificacao.json`. Foram aprovados 60 percursos desktop/mobile; oito percursos relevantes passaram novamente após os ajustes finais.

A alteração não acrescenta treino de modelos nem publicação web. O ensaio humano continua pendente. [Visita guiada](visita-experiencia.md).
