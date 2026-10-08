# Issue #19 — Seleção e coleções

É possível criar, renomear e eliminar coleções, guardar datasets diretamente dos resultados e retirar itens. As coleções e as referências ficam em PostgreSQL, conservando os metadados originais. Recarregar a página mantém a seleção. Uma ficha guardada apresenta o snapshot conservado, sem depender de nova consulta à fonte.

## Persistência e acesso

A seleção envia apenas a fonte e o identificador; o backend consulta o conector e guarda os metadados recebidos. Não aceita metadados fornecidos pelo navegador como evidência da fonte. Selecionar o mesmo registo novamente é idempotente. A identidade usa DOI e versão quando disponíveis; origens e valores divergentes são conservados.

O acesso usa uma sessão anónima de 30 dias. O token aleatório fica num cookie HttpOnly e SameSite Strict; a base de dados guarda o seu hash e verifica a expiração. Cookies são Secure em ambiente de produção com HTTPS. Leituras sem sessão não criam registos. A criação de uma sessão remove sessões expiradas e as suas coleções; os datasets partilhados não são eliminados nessa limpeza.

Cada operação verifica a propriedade da coleção. Um identificador conhecido não dá acesso a coleções de outra sessão. Escritas exigem o cabeçalho próprio da aplicação, sem CORS aberto. Limites de 50 coleções por sessão e 100 datasets por coleção são verificados com bloqueios transacionais. São rejeitados nomes vazios e identificadores inválidos.

## Verificação

Os testes de integração usam PostgreSQL real e fixtures das fontes: criação, renomeação, eliminação, seleção repetida, recuperação de metadados quando o conector falha, isolamento entre duas sessões e expiração verificada no servidor. Os testes de navegador usam a aplicação e a base de dados locais em desktop e mobile: recarregamento, sessão distinta, confirmação de eliminação e conservação do nome após uma falha simulada na criação.

A visita guiada usa uma pesquisa e seleção reais do Zenodo. A ficha é consultada depois de recarregar a página. Não se descarregam ficheiros nesta etapa.

## Limites

Esta sessão não é uma conta recuperável: limpar o cookie, mudar de navegador ou deixar a sessão expirar perde o acesso às coleções. A demonstração móvel partilha explicitamente o cookie da captura desktop apenas para apresentar a mesma coleção. O snapshot não acompanha futuras alterações da fonte. Comparação e relações são as issues #20 e #21.

Ver [visita guiada das coleções](../visita-colecoes.md). Branch: `issue/19-colecoes-selecao`.
