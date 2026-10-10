# Issue 73 — Idioma da anotação no DCAT

A exportação marcava sempre o título e a finalidade como português. Isso era incorreto quando o utilizador escrevia em inglês ou noutra língua. O ficheiro `dcat.ttl` passa a conservar os textos sem atribuir um idioma que não foi declarado. A língua da interface não determina a língua dos dados.

Branch: `issue/73-dcat-idioma`.

## Verificação

Dois casos de regressão analisam o grafo RDF exportado com texto português e inglês, verificam o conteúdo, a ausência de idioma inventado e as três distribuições. O teste existente constrói o ZIP, valida Croissant e reproduz os CSV sem rede.

Resultado: quatro testes aprovados; um teste de integração com PostgreSQL foi ignorado nesta execução por falta de base de teste configurada. Não foi contado como aprovado. O percurso completo de preparação e exportação passou em computador e telemóvel após atualizar o Docker.

## Consultar

Preparar, dividir e documentar um CSV; descarregar o pacote; abrir `dcat.ttl`. Os literais de título e descrição mantêm os caracteres originais sem o sufixo `@pt`. O original, as partições e os identificadores de distribuição mantêm-se conservados.

Não é declarada certificação DCAT ou FAIR. O projeto exporta um mapeamento RDF e valida separadamente a descrição Croissant.
