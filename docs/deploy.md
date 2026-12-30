# Deploy Icon studio

From the repository root with the Rising Cloudflare account selected, run

```sh
bun install --frozen-lockfile
bun run studio
bunx cf build
bunx cf deploy --prebuilt
```

The [Worker](../cloudflare.config.ts) serves [Icon studio](https://icons.rising.sh).
It embeds both pages. The build also writes reference drawings to
`out/private/drawings/`. The Worker checks the session before serving any
drawing. Keep `runWorkerFirst` enabled. Keep the output directory private. The standalone
HTML file opens without a login.

## Accounts

Set the database ID from [the Worker configuration](../cloudflare.config.ts).
Apply the schema once on a new database.

```sh
DB=a102cc27-af5f-4c20-90b4-6870931f062d
bunx cf d1 query "$DB" --sql "$(cat src/schema.sql)"
```

To issue a password, choose a username and an unused private file path.

```sh
sql=$(bun src/account.ts david "$HOME/icons-password") &&
  bunx cf d1 query "$DB" --sql "$sql"
```

The file holds the password. Move it to a password manager. The database
stores a digest of the generated 192-bit random value. Use the generator for
every password. Reissuing a username revokes its sessions. A session lasts
seven days or until sign-out. Save your recipe before signing out.
