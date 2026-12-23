# Minhas Finanças

Gestão financeira pessoal para computador e celular (PWA). Cada pessoa tem sua conta e vê somente os próprios dados.

- Resumo do mês e gráfico dos maiores gastos
- Receitas e despesas, com parcelamento
- Categorias com nome, ícone e cor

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
