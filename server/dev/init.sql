-- Local development and CI only: the restricted login the app uses (the password is public).
-- In production, create it once with a generated password (docs/BACKEND_PLAN.md).
create role aupair_app nologin;
create role aupair_api login password 'aupair' in role aupair_app;
