# Minhas Finanças

Gestão financeira pessoal para computador e celular (PWA). Cada pessoa tem sua conta e vê somente os próprios dados.

- Resumo do mês e gráfico dos maiores gastos
- Receitas e despesas, com parcelamento
- Categorias com nome, ícone e cor
- API para integrações, com tokens criados na tela **Integrações**

Feito com Next.js, Postgres, Drizzle e Better Auth.

## Rodar localmente

Requer Node 24, pnpm e Docker.

```bash
pnpm install
cp .env.example .env.local   # preencha BETTER_AUTH_SECRET
docker compose up -d --wait
pnpm db:migrate
pnpm dev
```

Abra http://localhost:3000.

## Testes

```bash
pnpm lint && pnpm typecheck
pnpm test                    # unitários e integração (recria o banco financas_test)
pnpm exec playwright install chromium
pnpm build && pnpm test:e2e  # recria o banco financas_e2e
```

## API de integrações

Crie um token em **Integrações** e envie-o no cabeçalho `Authorization`. O token dá acesso somente aos dados de quem o criou.

| Rota | O que faz |
|---|---|
| `GET /api/v1/categories` | Lista as categorias, inclusive arquivadas |
| `POST /api/v1/categories` | Cria uma categoria; se já houver outra de mesmo tipo e nome, devolve a existente |
| `GET /api/v1/transactions?month=2027-01` | Lista os lançamentos do mês |
| `PUT /api/v1/transactions` | Cria ou atualiza até 500 lançamentos, identificados por `source` e `externalId`; nunca exclui |

```bash
curl -X PUT http://localhost:3000/api/v1/transactions \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"source":"organizze","items":[{"externalId":"1","type":"expense","description":"Padaria","amountCents":1250,"date":"2027-01-10","categoryId":"<id da categoria>"}]}'
```

O `PUT` responde `{"created":1,"updated":0,"unchanged":0}` e grava tudo ou nada. Erros vêm como `{"error":"mensagem"}`: 400 para JSON inválido, 401 para token recusado e 422 para dados inválidos.

## Migrations

1. Altere `src/db/schema.ts`.
2. Gere o SQL com `pnpm db:generate --name descricao` e revise o arquivo em `drizzle/`.
3. Ao chegar na `main`, o workflow **Migrations em produção** aplica o que estiver pendente.

O workflow usa o secret `DATABASE_URL` do environment `production`. O deploy do app pode terminar antes ou depois das migrations, então cada uma precisa funcionar com a versão anterior do código: adicione primeiro, remova só em uma entrega posterior.

## Variáveis de ambiente

| Nome | Uso |
|---|---|
| `DATABASE_URL` | Conexão com o Postgres. Na Clever Cloud, termine com `?sslmode=no-verify`: criptografa a conexão e aceita o certificado próprio deles |
| `BETTER_AUTH_SECRET` | Assina as sessões; valor aleatório e secreto |
| `BETTER_AUTH_URL` | Endereço público do app |

## Publicação

Cada push na `main` publica o app na Vercel: https://minhas-financas-rose-eight.vercel.app
