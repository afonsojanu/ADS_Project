# #9 — Schema e migrações

Estado: **Em Produção**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foi implementado o modelo SQLAlchemy e uma migração inicial Alembic. O schema inclui entidades de datasets, referências, distribuições, repositórios, coleções, relações, preparações e anotações. Há restrições para identidade externa, seleção duplicada, estados de preparação e versões de anotação.

Eliminar uma coleção elimina os seus itens sem eliminar os datasets de outras coleções. A proveniência guarda o conteúdo original JSONB e a data de recolha com timezone. Os tamanhos das distribuições usam BigInteger.

## Como foi verificado

Três testes numa base PostgreSQL isolada verificam: coleção eliminada sem perder dataset/seleção da outra coleção; rejeição de seleção duplicada; recuperação dos metadados originais e rejeição de referência externa duplicada. Alembic check não encontrou divergências. O [job API/persistência](https://github.com/afonsojanu/ADS_Project/actions/runs/37833912701) passou, e a aplicação aplica a migração no arranque Docker.

## Limites e pontos em aberto

Existe estrutura de persistência, mas não há ainda endpoints nem ecrãs de coleções. Os dados sintéticos dos testes não são apresentados como datasets científicos. Atualizar updated_at da coleção quando os itens mudarem será responsabilidade do serviço dessa funcionalidade.

## Código, documentos e histórico

- [backend/src/ads/models.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/src/ads/models.py)
- [backend/migrations/versions/0001_initial_schema.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/migrations/versions/0001_initial_schema.py)
- [backend/tests/test_persistence.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/tests/test_persistence.py)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/09-persistencia)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/e46a3c7)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/9)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Ver o passo 6 para a ligação à base. O schema e as suas restrições são verificados pelos testes, não por uma screenshot da página inicial.
