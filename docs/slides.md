# Apresentação — ADS_Project 1.0.0

## 1. Da descoberta aos dados preparados

Projeto 2 · Arquitetura e Desenho de Software. OpenAIRE Graph, Zenodo e re3data. Um percurso que conserva contexto e decisões.

## 2. Escolher com contexto

Pesquisar e filtrar; ver metadados com origem; guardar opções, comparar e seguir relações declaradas. Campos ausentes continuam desconhecidos. Totais pertencem às fontes.

## 3. Uma arquitetura local simples

React/TypeScript → FastAPI/Python → PostgreSQL. Adaptadores externos, funções CSV puras e validação local. Monólito modular, transações e revisões.

## 4. Preparar um exemplo real

Zenodo 23077368, CC BY 4.0: 12 474 observações; retirar 120 vazios; 12 354 linhas limpas. Divisão temporal: 8 592 treino / 1 848 validação / 1 914 teste. Original e índices preservados; transformações ajustadas apenas no treino.

## 5. Documentar e reproduzir

Dicionário versionado e contexto do uso. Croissant validado com SDK; DCAT RDF verificado; licença/proveniência conservadas. Reprodução compara original e CSV preparados, índices e relatório. A inferência do leitor CSV e a qualidade científica têm limites explícitos.

## 6. Evidência e limites

102 testes API/persistência, cinco testes frontend e 52 percursos desktop/mobile. Cache p95 56 ms; perfil 20 MiB em 1,0–1,4 s com 2 CPU/4 GiB. Checkout limpo, persistência e recuperação verificados. CSV/20 MiB, sessão anónima local, temporários 24 h. Ensaio humano do grupo e entrega ao docente ainda por validar.
