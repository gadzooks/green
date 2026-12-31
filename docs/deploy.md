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
3. Updates staging, migrations included, and checks its page and API. Any failure stops here, before production
4. Stops if production has pending migrations. Review them, then run `pnpm release --migrate` to apply them
5. Deploys, then pushes the branch
6. Checks that the live page matches the build and that the API rejects a request with no token

Existing secrets are kept. The page can be blank for about a minute while new files spread.

## Staging

https://grow-staging.karwande.workers.dev is a copy of FitGrove with its own Worker, database and tokens. Every release goes there first, so a migration or deploy that breaks does so away from real people.

- **Made-up data only. Never copy the live database into it,** or export live data to a laptop. That would be a second set of health data to protect and delete.
- Its tokens are in `apps/api/.dev.vars.staging` (gitignored). `pnpm release` needs that file. On another computer, make new ones with `pnpm --filter @grow/api tokens staging`. The next release puts them in place.
- Wrangler commands need `--env staging` for staging and `--env ""` for production, for example `pnpm wrangler d1 info DB --env staging`.
- It counts toward the same daily limits as production, because the account shares them.

There is no separate QA environment. The API tests and `ios/test.sh` make a throwaway database each time.

## Watching database use

Past the free plan's daily database limit, FitGrove stops for everyone until midnight UTC. Every day, `usage.yml` on GitHub compares the last 7 full days with the limits (`scripts/usage.ts`). It opens an issue, "Database use is getting close to a limit", when a day reached:

- half of the daily limit for rows read (5 million) or written (100,000), or
- 100 ms or longer for the slowest 1 in 10 queries

While that issue is open, it is updated instead of opening another. It is public, like the repository, so it holds only totals.

**It needs two secrets,** and only warns in its own log until they exist:

1. In Cloudflare, open My Profile, API Tokens, Create Token, Custom token. Give it one permission: Account, Account Analytics, Read. It can't read or change the database's contents.
2. Run these from the repo. Each asks for the value, so it stays out of your shell history. `pnpm --filter @grow/api exec wrangler whoami` shows the account ID.

   ```sh
   gh secret set CLOUDFLARE_ANALYTICS_TOKEN
   gh secret set CLOUDFLARE_ACCOUNT_ID
   ```
3. Run it once: `gh workflow run usage.yml`, then `gh run list --workflow usage.yml`

GitHub turns scheduled checks off in a public repository after 60 days without any activity, and emails first. For a quick look by hand, run `pnpm wrangler d1 info DB` in `apps/api`.
