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

Open `/join` and connect with the `WRITE_TOKEN` from `apps/api/.dev.vars`, then log something to change the tree.

## First deploy

Already done: FitGrove runs at https://grow.karwande.workers.dev. These steps are for starting over.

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

Commit, then run this from the repo root:

```sh
pnpm release
```

It stops on the first failure. In order, it:

1. Refuses uncommitted changes, or a branch that is behind GitHub
2. Runs the tests, type checks and build
3. Stops if production has pending migrations. Review them, then run `pnpm release --migrate` to apply them
4. Deploys, then pushes the branch
5. Checks that the live page matches the build and that the API rejects a request with no token

Existing secrets are kept. The page can be blank for about a minute while new files spread.
