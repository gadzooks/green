# Run and deploy

## Run locally

```sh
pnpm install
pnpm --filter @grow/api tokens     # random local tokens in apps/api/.dev.vars
pnpm build                         # art, icons and PWA
pnpm --filter @grow/api db:local   # create the local database
pnpm --filter @grow/api dev        # everything at http://localhost:8797
```

Use `pnpm dev` instead of the last command to get hot reload at http://localhost:5183.

Connect with the `WRITE_TOKEN` from `apps/api/.dev.vars`, then log something to change the tree.

## First deploy

Already done: Grow runs at https://grow.karwande.workers.dev. These steps are for starting over.

Run these from `apps/api`, after `pnpm build`.

1. `pnpm wrangler login`
2. `pnpm wrangler d1 create grow`, then set `database_id` in `wrangler.jsonc` to the printed ID. Run `pnpm db:local` again, because local data is stored per ID
3. `pnpm wrangler d1 migrations apply DB --remote`
4. `pnpm tokens production`, which writes `.dev.vars.production` (gitignored)
5. `pnpm wrangler deploy --secrets-file .dev.vars.production`

Save both tokens in a password manager. To copy one without printing it:

```sh
grep '^READ_TOKEN=' .dev.vars.production | cut -d= -f2 | tr -d '\n' | pbcopy
```

## Later deploys

From the repo root:

1. `pnpm test && pnpm typecheck && pnpm build`
2. `pnpm --filter @grow/api exec wrangler d1 migrations apply DB --remote`
3. `pnpm --filter @grow/api exec wrangler deploy`

Existing secrets are kept. The page can be blank for about a minute while new files spread.
