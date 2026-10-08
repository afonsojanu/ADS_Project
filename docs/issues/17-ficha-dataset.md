# Issue #17 — Ficha interna do dataset

Cada resultado tem “Ver ficha”. A aplicação atualiza os metadados usando o identificador próprio de cada fonte e apresenta descrição completa, DOI, versão, autores, temas, licença, acesso e distribuições. Quando existe proveniência múltipla, cada fonte tem o seu bloco: diferenças de valores não são escondidas por uma escolha silenciosa.

Campos ausentes são identificados como não disponibilizados. As descrições HTML são convertidas para texto, preservando separação de parágrafos e removendo scripts/estilos. Ligações usam protocolos HTTP/HTTPS; DOIs têm validação sintática e codificação dos caracteres do sufixo para não os confundir com query/fragmento de URL.

## Evidências

A captura real usa o registo Zenodo `23077368`, DOI `10.5281/zenodo.23077368`, versão `2025-10-31`, licença `cc-by-4.0` e seis distribuições. A pesquisa que o encontrou aplicou acesso aberto e formato CSV na fonte. A ficha apresenta nomes, tamanhos, checksums e ligações dos ficheiros que a fonte disponibiliza publicamente.

Testes de navegador verificam descrição, autoria, ficheiro restrito sem ligação pública, rejeição de protocolo perigoso, recuperação do foco ao voltar e falha de atualização com manutenção dos metadados da pesquisa. Estes percursos são executados em desktop e mobile. Testes unitários verificam URLs e DOIs, incluindo caracteres `?` e `#`.

Se a atualização de uma fonte falhar, aparece aviso e são apresentados os metadados já obtidos na pesquisa, identificados como tal. Há timeout e cancelamento; respostas de uma ficha anterior não alteram uma ficha nova. Ao abrir, o foco vai para o título; ao voltar, regressa ao botão do resultado. Termo, filtros e página ficam conservados.

## Limites

Esta ficha apresenta o que as fontes declaram, sem validar qualidade científica, licença ou ficheiros por inspeção. Acesso aberto não substitui autorização para reutilização. OpenAIRE pode fornecer apenas páginas de destino; essas páginas não são tratadas como downloads. Navegação estruturada de relações científicas é a issue #21; ligações ao DOI e ao registo original já funcionam.

Ver [visita guiada com capturas reais](../visita-metadados.md). Branch preservada: `issue/17-ficha-dataset`.
