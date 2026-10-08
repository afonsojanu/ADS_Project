# Inspecionar um CSV — visita guiada

Capturas reais de 8 de outubro de 2026. O ficheiro pertence ao registo Zenodo `23077368`, DOI `10.5281/zenodo.23077368`, licença CC BY 4.0 declarada pela fonte. Esta visita ainda não aplica limpeza ou divisão dos dados.

## 1. Escolher o ficheiro e verificar condições

Na ficha, usar “Inspecionar este CSV” no ficheiro `data.csv`. A área de preparação identifica a origem, a licença e o separador. A importação exige confirmação de que o utilizador tem autorização para tratar o ficheiro.

![Ficheiro e condições antes da importação](images/perfil-csv/03-condicoes-importacao.png)

## 2. Consultar o perfil

O original importado tem 392 118 bytes, 12 474 linhas e três colunas. A aplicação calcula o perfil e conserva o original sem alterações. A validade e o SHA-256 ficam visíveis; o original pode ser descarregado enquanto estiver disponível.

![Perfil do CSV real](images/perfil-csv/04-perfil-real.png)

## 3. Inspecionar colunas e amostra

As colunas são `reservoir`, `month_end` e `storage_ml`. A última tem 120 valores vazios. Não há duplicados de linha. Os tipos são inferidos do conteúdo; datas ainda aparecem como texto nesta inspeção. A amostra limita-se a 20 linhas e não altera o ficheiro guardado.

![Amostra limitada dos dados originais](images/perfil-csv/05-amostra-real.png)

## 4. Retomar a consulta no telemóvel

O perfil também funciona no Pixel 7 emulado. Esta captura partilha explicitamente a sessão desktop para consultar a mesma preparação. Uma sessão independente não tem acesso ao ficheiro.

![Perfil num ecrã móvel](images/perfil-csv/06-perfil-mobile.png)

Os ficheiros expiram após 24 horas por defeito. O registo da operação e a proveniência continuam consultáveis durante a sessão, mas a amostra e o conteúdo deixam de estar disponíveis. Ainda não existem transformações ou pacote preparado nesta etapa.

[Detalhes e verificações da issue #22](issues/22-importacao-perfil-csv.md).
