# Domínio e persistência

```mermaid
erDiagram
  DATASET ||--o{ DISTRIBUICAO : disponibiliza
  DATASET ||--o{ REFERENCIA_FONTE : preserva
  COLECAO ||--o{ ITEM_COLECAO : contem
  DATASET ||--o{ ITEM_COLECAO : selecionado
  DATASET ||--o{ RELACAO : origem
  REPOSITORIO ||--o{ REFERENCIA_FONTE : descreve
  DISTRIBUICAO ||--o{ PREPARACAO : utiliza
  COLECAO ||--o{ PREPARACAO : organiza
  DATASET ||--o{ ANOTACAO : documenta
```

| Entidade | Conteúdo e restrições |
| --- | --- |
| Dataset | UUID local, título, descrição, DOI normalizado opcional, versão, autores, temas, licença e direitos opcionais; campos desconhecidos não têm valores inventados. |
| ReferênciaFonte | Dataset, serviço, ID externo, metadados originais JSON, data de recolha, URL de origem. Única por serviço/ID externo. |
| Distribuição | Dataset, ID externo opcional, nome, URL, formato, tamanho/checksum opcionais e acesso. Nunca inferir acesso a partir de metadados públicos. |
| Repositório | ID re3data opcional, nome, URL, áreas e política de acesso. |
| Coleção | UUID, proprietário/sessão, nome, criação e atualização. |
| ItemColeção | Coleção + dataset únicos; pode guardar notas de seleção. |
| Relação | Dataset origem, identificador destino, tipo, fonte e metadados opcionais; destino pode ser externo e não resolvido. |
| Preparação | Coleção/distribuição opcionais para CSV local, proprietário, estado, parâmetros, original, resultado, erro e datas. Caminhos internos não são devolvidos ao navegador. |
| Anotação | Dataset, proprietário, tarefa, coluna alvo, campos/rótulos, autoria, origem, limitações e versão. |

## Identidade e versões

O UUID local identifica o registo na aplicação. Serviço + ID externo identifica uma referência. DOI equivalente pode sugerir união de referências apenas se a versão for compatível. DOI de conceito e DOI de versão são distintos; não deduplicar indiscriminadamente. Sem identificadores fiáveis, manter registos separados e assinalar possível correspondência. Nunca usar título como chave única.

## Persistência

PostgreSQL e JSONB para campos variáveis das fontes; relações e identificadores relevantes em colunas indexadas. Migrações Alembic são a única forma documentada de evoluir o schema. As operações de coleção são transacionais. Eliminar uma coleção elimina os seus itens, não os datasets de outras coleções. Guardar timestamps com timezone UTC.

A política de acesso deverá aplicar o proprietário a todas as consultas de coleções, preparações e anotações. Um UUID imprevisível é um identificador, não uma autorização. Os dados de demonstração não contêm informação pessoal.
