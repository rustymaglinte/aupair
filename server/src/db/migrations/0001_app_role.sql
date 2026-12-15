-- The app connects as a login that is a member of `aupair_app`: it can read and write
-- rows but can't change the schema. Roles belong to the whole cluster, so one may exist
-- already (local setup creates it, so does another database on the same server).
do $$
begin
  create role aupair_app nologin;
exception
  when duplicate_object or unique_violation then null;
end
$$;

revoke create on schema public from public;
grant usage on schema public to aupair_app;

-- Whatever later migrations create is usable by the app without repeating grants.
-- A table that needs less (an append-only audit log) revokes it in its own migration.
alter default privileges in schema public grant select, insert, update, delete on tables to aupair_app;
alter default privileges in schema public grant usage, select on sequences to aupair_app;
