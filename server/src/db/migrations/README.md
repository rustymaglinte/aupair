# Migrations

- One SQL file per change, named `NNNN_what_it_does.sql`, applied in name order.
- Forward only: never edit or rename a file that has been merged. Fix a mistake with a new migration.
- All pending files run in one transaction: if one fails, none are applied. Statements that can't run in a transaction (`create index concurrently`) don't work here.
- Keep each change compatible with the app version still running while a deploy replaces it.
- Put rules the app relies on in the database too (`check`, `unique`, triggers).
