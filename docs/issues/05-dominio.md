# #5 — Modelo de domínio e proveniência

Estado: **Em Revisão**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foram definidos Dataset, Distribuição, ReferênciaFonte, Repositório, Coleção, ItemColeção, Relação, Preparação e Anotação. O modelo distingue identidade local de identificadores externos e guarda metadados originais com origem/data.

O DOI é uma pista de identidade, mas versões e DOI de conceito não devem ser fundidos indiscriminadamente. Títulos não são chaves únicas. A persistência usa relações e restrições para os campos estruturais, com JSONB para os conteúdos variáveis das fontes.

## Como foi verificado

A documentação foi concretizada no schema da issue #9. Os testes PostgreSQL comprovam a identidade única por fonte/ID, a conservação dos metadados e a integridade dos itens de coleção. Não comprovam ainda normalização ou deduplicação de respostas reais de OpenAIRE/Zenodo.

## Limites e pontos em aberto

Rever o modelo com exemplos reais quando os conectores existirem. O isolamento descrito terá de ser aplicado também nos serviços e endpoints; um UUID, por si só, não autoriza acesso.

## Código, documentos e histórico

- [docs/arquitetura/dominio.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/arquitetura/dominio.md)
- [backend/src/ads/models.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/src/ads/models.py)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/05-dominio)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/aebc801)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/5)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Esta issue é desenho/documentação; as imagens mostram a base executável das issues #8–#10, sem transformar componentes planeados em funcionalidades prontas.
