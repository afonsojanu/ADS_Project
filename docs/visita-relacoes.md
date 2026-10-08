# Relações científicas — visita guiada

A captura usa os metadados reais do Zenodo para `10.5281/zenodo.23077368`. As ligações foram declaradas pela fonte; não resultam de títulos parecidos ou inferências da aplicação.

## 1. Consultar a ficha

Pesquisar “climate” no Zenodo e abrir a ficha. A proveniência identifica o registo que declarou as relações.

![Ficha do registo real](images/relacoes/02-ficha-real.png)

## 2. Ler o sentido da relação

“É idêntico a” (`isIdenticalTo`) aponta para a versão original em publicdata.au. “É uma versão de” (`isVersionOf`) aponta para a série; “Deriva de” (`isDerivedFrom`) para o recurso de origem. O identificador e o código declarado ficam visíveis.

![Relações reais declaradas pelo Zenodo](images/relacoes/03-relacoes-reais.png)

## 3. Seguir a referência

“Abrir referência externa” abre o destino numa nova janela. Esta captura documenta a navegação para o recurso original. A disponibilidade desse serviço pode mudar depois da demonstração.

![Recurso externo seguido pela relação](images/relacoes/05-recurso-ligado.png)

## 4. Consultar num ecrã pequeno

A lista também funciona no Pixel 7 emulado. URLs longos ficam dentro da largura da página.

![Relações num ecrã móvel](images/relacoes/04-relacoes-mobile.png)

Quando a fonte não declara relações, a ficha informa essa ausência nos metadados recebidos. Uma integração sem suporte ou dados inválidos têm mensagens próprias. Identificadores não resolúveis continuam visíveis, sem uma ligação fabricada.

[Detalhes e verificações da issue #21](issues/21-relacoes-cientificas.md).
