# Comparar datasets — visita guiada

Capturas de 8 de outubro de 2026, com duas seleções reais: um registo Zenodo e outro OpenAIRE. Os metadados foram conservados em PostgreSQL antes da comparação.

## 1. Reunir opções na coleção

Criar uma coleção e guardar os resultados relevantes. Para esta visita foi pesquisado “climate” em cada fonte. A aplicação permite organizar a seleção antes de decidir que dados analisar.

![Coleção da comparação](images/comparacao/01-criar-colecao.png)

## 2. Comparar duas fontes no mesmo ecrã

Selecionar dois datasets na área “Comparar a seleção” e abrir a tabela. A coluna esquerda corresponde ao DOI `10.5281/zenodo.23077368`; a direita ao DOI `10.7910/dvn/xptmgf`. Cada valor identifica a fonte.

![Comparação real de Zenodo e OpenAIRE](images/comparacao/02-comparacao-fontes.png)

## 3. Ler diferenças e campos ausentes

Licença, acesso, versão e ficheiros podem variar. Um campo desconhecido é apresentado como “Não disponibilizado”; não é completado por uma suposição. A ficha guardada pode ser aberta a partir de cada coluna para consultar mais detalhes.

![Licença e acesso conservados por fonte](images/comparacao/03-valores-por-fonte.png)

## 4. Usar a tabela no telemóvel

Num ecrã pequeno, a tabela tem deslocamento horizontal próprio. A página conserva a largura do dispositivo. O Pixel 7 emulado partilha a sessão da demonstração para mostrar a mesma coleção.

![Comparação em ecrã móvel](images/comparacao/04-comparacao-mobile.png)

A comparação não avalia o conteúdo nem atribui automaticamente uma pontuação aos datasets. A preparação para treino é uma etapa posterior.

[Detalhes e verificações da issue #20](issues/20-comparacao-datasets.md).
