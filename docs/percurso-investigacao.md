# Percurso de investigação

Este percurso liga a descoberta à preparação sem transformar a aplicação num arquivo de ficheiros. As coleções guardam referências e decisões; os ficheiros continuam nas fontes, salvo quando o investigador inicia expressamente a importação de um CSV ou TSV suportado.

## 1. Pesquisar e delimitar o resultado

Em **Pesquisar**, indique o tema e aplique os filtros. **Páginas carregadas** reúne por identificador os resultados das páginas consultadas nesta sessão, até 20 páginas; a **Página atual** permanece disponível. Títulos iguais sem identificador confirmado são assinalados, sem serem fundidos. Nenhuma vista representa o catálogo inteiro ou avalia a qualidade científica. Guarde a pesquisa numa coleção: o histórico conserva os filtros aplicados, o estado das fontes e um índice da página atual, sem descarregar datasets.

## 2. Comparar referências de várias pesquisas

Guarde na mesma coleção as referências relevantes de diferentes páginas ou pesquisas. Em **Coleções → Triagem entre pesquisas**, escolha critérios de acesso, licença e formato. A lista ordena todas as referências guardadas nessa coleção segundo os campos declarados, distinguindo o que é confirmado, o que falta confirmar e o que contraria o critério. A posição é uma ajuda à leitura, não uma recomendação automática.

## 3. Rever a origem antes de decidir

Na **Biblioteca**, abra uma referência e escolha **Verificar alterações**. A aplicação consulta cada fonte e compara o registo atual com o que foi guardado: título, DOI, versão, licença, acesso, descrição e lista de ficheiros. A comparação é feita a pedido; uma fonte indisponível aparece como tal. Os metadados guardados permanecem intactos para que a decisão anterior continue compreensível.

Registe na referência se é candidata, excluída com fundamento ou se precisa de avaliação. Uma licença declarada não dispensa a consulta das condições na origem.

## 4. Preparar com contexto

Na ficha de uma referência da coleção, escolha um CSV ou TSV público do Zenodo para preparar. Quando a importação é permitida, a preparação conserva a associação à coleção, o objetivo do estudo e a decisão registada. A API confirma que a referência pertence à coleção do utilizador e que corresponde ao registo Zenodo indicado. A limpeza, divisão e anotação seguem o percurso normal da preparação.

Se o tamanho declarado exceder **20 MiB**, a ficha permite descarregar um **plano descritivo em JSON** e uma [ferramenta local de validação e divisão](preparacao-ficheiros-grandes.md). O plano contém metadados disponíveis e verificações sugeridas; não contém o ficheiro. O investigador obtém o original na fonte com autorização e executa a ferramenta no seu computador. Esta via não substitui a limpeza, anotação e exportação completas da aplicação nem confirma a adequação do dataset. Um ficheiro sem tamanho declarado continua sujeito à verificação do servidor antes de qualquer importação.

## 5. Apresentar o estudo

Em **Coleções → Dossiê**, consulte o objetivo da coleção, as pesquisas e filtros guardados, as referências com decisões e as preparações associadas. Exporte o resumo em texto para apoiar a apresentação ou a discussão com outro investigador. O dossiê é um registo de metadados e decisões: não inclui os CSV, amostras, resultados de treino ou uma análise automática da qualidade científica.

Para demonstrar este percurso sem depender das fontes externas, os testes de interface simulam respostas de OpenAIRE e Zenodo e exercitam também metadados incompletos, alterações de licença e ficheiros acima do limite local. Os testes de backend confirmam isolamento por proprietário do dossiê e do contexto de preparação. Consulte [verificação](verificacao.md) para os comandos.
