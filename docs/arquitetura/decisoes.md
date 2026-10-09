# Decisões de arquitetura

## ADR 001 — Monólito modular

Estado: adotado para a primeira versão. Precisamos de pesquisa, persistência e processamento, mas não de operações distribuídas. Alternativas: microserviços ou lógica inteira no frontend. Escolhemos uma API com módulos separados: simplifica execução, transações e testes; os conectores evitam dependência direta das fontes. Consequência: partilha de recursos; processamento pesado poderá exigir fila/worker mais tarde, com medição antes da alteração.

## ADR 002 — React/TypeScript e FastAPI/Python

React oferece componentes para fichas, filtros e comparação; TypeScript ajuda a manter contratos. Python permite reutilizar ferramentas tabulares na preparação. Alternativas: aplicação Python com templates ou backend Java/Node. A escolha implica dois ambientes e cuidado com contratos; OpenAPI e testes devem impedir divergências. Não adicionar frameworks apenas para aumentar a stack.

## ADR 003 — PostgreSQL e migrações

Precisamos de coleções relacionais, proveniência e campos heterogéneos. PostgreSQL combina restrições com JSONB. Alternativas: SQLite para demonstração ou armazenamento documental. Optamos por PostgreSQL desde o início para evitar duas semânticas de banco de dados. Alembic regista mudanças; a issue #22 acrescenta conteúdo temporário limitado em BYTEA, separado dos metadados.

## ADR 004 — Original imutável e preparação reproduzível

Adotado na issue #22: conteúdo temporário em PostgreSQL BYTEA, numa tabela privada separada, com IDs gerados pelo servidor. O limite por ficheiro é 20 MiB e o conjunto tem quota de 512 MiB. A decisão substitui o volume privado planeado: para estes limites simplifica transações, isolamento e eliminação, e evita construir caminhos com nomes enviados pelo utilizador. Implica mais carga/backup na base; ficheiros maiores exigirão uma decisão própria de armazenamento externo.

O original é imutável. Registar parâmetros e semente; eliminar conteúdo e amostras ao expirar, preservando operações, checksums e proveniência até a sessão expirar. O detalhe expirado continua consultável, enquanto descarga e execução recebem 410. Ao expirar a sessão anónima, os seus registos de preparação são removidos pela limpeza. Não confiar no nome recebido como um caminho.

## ADR 005 — Acesso e conformidade

Começar com leitura pública das APIs, sem conta paga. Segredos opcionais ficam no backend. O acesso final à aplicação depende do modo de publicação; sessão isolada não equivale a autenticação completa. Croissant valida a descrição de um dataset; DCAT descreve catálogo/distribuições. FAIR é orientação e não certificação. A adequação ao treino exige avaliação humana e dados conhecidos.

## Implantação inicial

```mermaid
flowchart LR
  Browser[Navegador: localhost:5180] --> Web[Frontend: imagem Node para build / servidor HTTP]
  Web -->|proxy /api| Backend[Backend: porta interna 8000]
  Backend --> DB[(PostgreSQL: rede privada)]
  Backend --> Assets[(Conteúdo privado BYTEA, quota limitada)]
  Assets --> DB
  Backend --> Internet[APIs externas HTTPS]
```

Compose tem rede do projeto, volume PostgreSQL e healthchecks. O navegador usa a mesma origem e o proxy encaminha `/api`; a base não é exposta à Internet. A execução fora do Docker usa Vite na porta 5180, API em 8010 e PostgreSQL local na porta 5440, com variáveis documentadas. Publicação exige HTTPS, controlo de acesso, quotas, backup e a revisão #27. Não alojar antes dessa validação.

## ADR 006 — Preparação privada e revisões

Adotado nas issues 23–27. Cada confirmação guarda parâmetros, checksum e revisão. Limpeza e divisão são operações separadas; voltar à limpeza invalida derivados, e uma nova divisão exige rever a anotação. Alternativa: um único formulário que substitui ficheiros sem versões. Escolhemos etapas explícitas para permitir comparação antes de confirmar, prevenir corridas entre abas e conservar o original. Consequência: mais validação de estado e algumas operações rejeitadas com 409 quando o cliente está desatualizado.

## ADR 007 — Normas com validação de âmbito explícito

Adotado na issue 26. Croissant 1.0 é validado com mlcroissant e leitura integral das três partições. O contexto é local e os FileObjects são mapeados para ficheiros privados. DCAT 3 é exportado como RDF com sintaxe/distribuições verificadas. Alternativa: produzir apenas JSON decorativo ou afirmar conformidade sem validador. Escolhemos ferramentas reais e registo de avisos. A inferência CSV do SDK pode diferir dos valores literais; a validação não certifica equivalência de cada valor. A reprodução independente e os SHA-256 fixam os dados autoritativos.

## ADR 008 — Demonstração local reproduzível

Preferência confirmada pelo grupo e instalação verificada na issue 30: Docker local, sem alojamento público nesta fase. Imagens por digest, dependências com lockfiles, migrações e healthchecks. A escolha evita contas e custos e facilita a apresentação; não dispensa Internet no primeiro build ou nas pesquisas externas. A importação local e um exemplo com licença documentada permitem demonstrar o pipeline sem as APIs. A publicação futura exige rever proxy, HTTPS, acesso e limites distribuídos.

## ADR 009 — Navegação por páginas e estado preservado

Adotado na issue 59. A página inicial passa a apresentar o projeto; pesquisa, coleções, preparação, repositórios e informação do projeto têm URLs próprios. Alternativa: manter todas as ferramentas na landing page ou desmontar cada formulário ao sair. Escolhemos páginas com montagem na primeira visita e conservação do estado enquanto o separador permanece aberto. O conjunto de páginas é fixo e limitado.

O controlador usa History API e links reais, trata Voltar/Avançar, conserva a posição por página, anuncia o destino pelo foco no título e aceita os antigos links por âncora. Os providers ficam acima das páginas para permitir escolher um CSV numa ficha e abri-lo na preparação. Não é adicionada uma biblioteca de routing para este conjunto simples; rotas dinâmicas, carregamento de dados por URL ou autenticação por página justificariam reavaliar essa escolha. Testes de navegador cobrem os contratos de navegação.

Consequências: resultados e rascunhos continuam em memória nas páginas visitadas, mas não sobrevivem a um recarregamento. As coleções e preparações já guardadas continuam a ser recuperadas da API. O globo ilustrativo pertence apenas ao início; não consulta serviços de mapas ou de telemetria e deixa de desenhar quando pausado, fora da área visível ou desmontado.
