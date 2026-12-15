-- Postgres lets everyone create temporary tables; the app has no use for them.
do $$
begin
  execute format('revoke temporary on database %I from public', current_database());
end
$$;
