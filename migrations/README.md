# Migrations

These files upgrade databases that were created **before** `../schema.sql` became the complete schema.

- New installs: ignore this folder and run `schema.sql`.
- Old databases: apply, in order, only the files the database lacks. `duplicate column name` / `already exists` means it is already applied.
- Changing the database in future: add `migrateN.sql` here **and** update `../schema.sql` in the same commit.

    npx wrangler d1 execute mindscrap --remote --file=migrations/migrate2.sql
