# Issue #20 — Comparação lado a lado

A coleção permite escolher entre dois e quatro datasets e apresentar uma tabela no mesmo ecrã. Podem ser adicionadas ou retiradas opções sem eliminar os itens da coleção. A tabela apresenta título, DOI, versão, temas, autores, formato declarado, licença, acesso, nomes e tamanhos dos ficheiros e descrição.

## Valores e proveniência

Cada célula apresenta os valores por fonte. Não combina licenças divergentes nem escolhe um valor silenciosamente. As fichas abertas a partir da tabela usam exatamente os metadados guardados usados na comparação, sem uma atualização externa que pudesse mudar os valores durante a consulta.

“Não disponibilizado” é um valor desconhecido, não “não aplicável”. Os conectores atuais nem sempre disponibilizam o formato como campo explícito: a extensão do nome continua visível nos ficheiros, mas não é convertida numa afirmação sobre o conteúdo. Não há pontuação de qualidade nem ranking automático.

## Verificação

O teste de navegador compara fixtures de fontes distintas, com licença conhecida e ausente, versão, descrição e ficheiro de tamanho zero. Verifica a proveniência, o impedimento de comparação com apenas um dataset, consulta da ficha sem chamadas às fontes e retirada de uma opção. Executado em desktop e mobile.

A demonstração real compara `10.5281/zenodo.23077368` (Zenodo) com `10.7910/dvn/xptmgf` (OpenAIRE). Ambos foram pesquisados e selecionados pela aplicação antes da captura. A tabela fica dentro de uma região com deslocamento horizontal em ecrãs pequenos, sem alargar a página inteira.

## Limites

A comparação é de metadados guardados, não de conteúdo dos ficheiros. Ausência de um campo não é um defeito científico demonstrado. A tabela não decide compatibilidade jurídica ou aptidão para treino. A escolha para comparação fica na interface durante a consulta; os datasets continuam persistidos na coleção.

Ver [visita guiada da comparação](../visita-comparacao.md). Branch: `issue/20-comparacao-datasets`.
