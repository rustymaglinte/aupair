-- A new password ends every session and outstanding reset link in the same transaction,
-- so no failure afterwards can leave one working.
create function account_password_changed() returns trigger language plpgsql as $$
begin
  if new."password" is distinct from old."password" then
    delete from "session" where "userId" = new."userId";
    delete from "verification" where "value" = new."userId";
  end if;
  return new;
end
$$;

create trigger account_password_changed
  after update on "account"
  for each row execute function account_password_changed();

create index "verification_value_idx" on "verification" ("value");
