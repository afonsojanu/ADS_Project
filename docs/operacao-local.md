# Executar e conservar a demonstração local

## Arranque

Instalar Docker Desktop com Compose e arrancá-lo. Na raiz do checkout:

```sh
docker compose up --build -d --wait
```

Abrir http://127.0.0.1:5180 e verificar /api/ready. Não é necessário instalar Node ou Python no computador para este modo. A primeira construção necessita de Internet para imagens e dependências; depois é possível usar a importação local mesmo quando as APIs estão indisponíveis.

As imagens base estão fixadas por digest e as dependências por lockfiles. As migrações são aplicadas antes da API arrancar. A base fica na rede privada e os dados num volume persistente. Não existe publicação na web nesta entrega.

Para outro porto, definir ADS_WEB_PORT em .env ou no terminal. O exemplo .env.example contém apenas valores locais; nunca guardar tokens reais no Git.

## Verificar / parar

```sh
docker compose ps
docker compose logs --tail=100 backend
docker compose stop
docker compose start
```

`stop` mantém o volume. Não usar `down -v` para uma demonstração que queira conservar. Os ficheiros de preparação expiram segundo o prazo indicado, mesmo com volume persistente. O cookie pertence ao navegador; mudar de navegador não dá acesso às mesmas coleções.

## Cópia de segurança local

Com o projeto em execução, numa pasta privada:

```sh
docker compose exec -T db pg_dump -U ads -d ads -Fc > ads-backup.dump
```

Esta cópia contém dados e sessões da aplicação. Para testar a recuperação sem alterar a base de trabalho:

```sh
docker compose exec -T db createdb -U ads ads_restore
docker compose exec -T db pg_restore -U ads -d ads_restore --no-owner < ads-backup.dump
docker compose exec -T db psql -U ads -d ads_restore -c 'SELECT count(*) FROM collections;'
```

Usar um nome novo se ads_restore já existir. Este teste cria uma base separada; não restaura por cima dos dados de trabalho. O prazo dos temporários não é renovado pelo backup.

## Antes de apresentar

Arrancar com antecedência, confirmar os três serviços saudáveis e abrir a aplicação no mesmo navegador da preparação. Guardar o ZIP exportado e ter o CSV de demonstração disponível. Se a Internet falhar, usar a importação local e explicar que a pesquisa externa depende das fontes.
