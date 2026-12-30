-- Who may see what, checked by PostgreSQL itself (row-level security).
-- For every question, the back end says who is asking: which hospital, which job, and which key or visit was shown.
-- Without that, a table looks empty. So if our Python code forgets to check the hospital, the rows of others still stay hidden.
create extension if not exists vector;
create schema if not exists clean;
create schema if not exists curavista;

create or replace function curavista.my(what text) returns text language sql stable as $$ select nullif(current_setting('my.' || what, true), '') $$;
create or replace function curavista.my_place() returns int language sql stable as $$ select curavista.my('place')::int $$;
create or replace function curavista.my_key() returns int language sql stable as $$ select curavista.my('key')::int $$;

create table if not exists curavista.places (id serial primary key, name text unique not null, paused boolean not null default false);
create table if not exists curavista.keys (
    id serial primary key, place_id int not null references curavista.places on delete cascade, role text not null,
    key_hash text unique not null, ends timestamptz not null, stopped boolean not null default false, last_seen timestamptz,
    phone_secret text, phone_ready boolean not null default false, last_code bigint not null default 0);
-- Names live apart from everything else. Only the hospital's own admin can read them
create table if not exists curavista.people (key_id int primary key references curavista.keys on delete cascade, place_id int not null, name text not null);
create table if not exists curavista.spare_codes (code_hash text primary key, key_id int not null references curavista.keys on delete cascade);
create table if not exists curavista.visits (
    token_hash text primary key, key_id int not null references curavista.keys on delete cascade, place_id int not null,
    ends timestamptz not null, seen timestamptz not null default now());
create table if not exists curavista.log (
    id serial primary key, at timestamptz not null default now(), what text not null,
    key_id int not null references curavista.keys on delete cascade, place_id int not null);
create table if not exists curavista.workspaces (place_id int primary key references curavista.places on delete cascade, saved jsonb, risk_model jsonb);
create table if not exists curavista.patients (
    place_id int not null references curavista.places on delete cascade, patient_id text not null, risk float not null, level text not null,
    reasons jsonb not null, primary key (place_id, patient_id));
create table if not exists curavista.choices (
    id serial primary key, place_id int not null references curavista.places on delete cascade, patient_id text not null, risk float not null,
    choice text not null, reason text, made timestamptz not null default now());

-- Two database users that are not allowed to skip the rules: "app" for the website, and "models" for the forecasting code
do $$
declare t record;
begin
    if not exists (select from pg_roles where rolname = 'curavista_app') then create role curavista_app; end if;
    if not exists (select from pg_roles where rolname = 'curavista_models') then create role curavista_models; end if;
    alter role curavista_app login nosuperuser nobypassrls nocreatedb nocreaterole;
    alter role curavista_models login nosuperuser nobypassrls nocreatedb nocreaterole;
    -- the models own the forecast tables, and have no right to anything in the curavista schema
    execute format('grant create on database %I to curavista_models', current_database());
    alter schema clean owner to curavista_models;
    grant usage, create on schema public to curavista_models;
    for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'clean') loop
        execute format('alter table %I.%I owner to curavista_models', t.schemaname, t.tablename);
    end loop;
    -- switch the rules on, and remove old ones so they can be written again below
    for t in select tablename from pg_tables where schemaname = 'curavista' loop
        execute format('alter table curavista.%I enable row level security; alter table curavista.%I force row level security', t.tablename, t.tablename);
    end loop;
    for t in select policyname, tablename from pg_policies where schemaname = 'curavista' loop
        execute format('drop policy %I on curavista.%I', t.policyname, t.tablename);
    end loop;
end $$;
-- the website may read the forecast tables, also the ones that are made later
grant usage on schema public, clean, curavista to curavista_app;
grant select on all tables in schema public, clean to curavista_app;
alter default privileges in schema public, clean grant select on tables to curavista_app;
alter default privileges for role curavista_models in schema public, clean grant select on tables to curavista_app;
grant select, insert, update, delete on all tables in schema curavista to curavista_app;
grant usage on all sequences in schema curavista to curavista_app;

-- ---------- The rules ----------
-- Signing in: you only see the one key or visit whose secret you already have
create policy shown on curavista.keys using (key_hash = curavista.my('secret'));
create policy shown on curavista.visits using (token_hash = curavista.my('secret'));
create policy shown on curavista.spare_codes using (key_id = curavista.my_key());
create policy own on curavista.keys for select using (id = curavista.my_key());
create policy own on curavista.places for select using (id = curavista.my_place());
create policy own on curavista.log for select using (key_id = curavista.my_key());
create policy write on curavista.log for insert with check (key_id = curavista.my_key() and place_id = curavista.my_place());

-- The owner: hospitals and their admin keys. Nothing else
create policy owner on curavista.places using (curavista.my('role') = 'owner');
create policy owner on curavista.keys for select using (curavista.my('role') = 'owner');
create policy owner_makes on curavista.keys for insert with check (curavista.my('role') = 'owner' and role = 'admin');
create policy owner_stops on curavista.keys for update using (curavista.my('role') = 'owner' and role = 'admin');

-- The admin: the keys, names and log of one hospital
create policy admin_reads on curavista.keys for select using (curavista.my('role') = 'admin' and place_id = curavista.my_place());
create policy admin_makes on curavista.keys for insert with check (curavista.my('role') = 'admin' and place_id = curavista.my_place() and role in ('manager', 'care', 'analyst'));
create policy admin_stops on curavista.keys for update using (curavista.my('role') = 'admin' and place_id = curavista.my_place() and role in ('manager', 'care', 'analyst'));
create policy admin on curavista.people using (curavista.my('role') = 'admin' and place_id = curavista.my_place());
create policy admin on curavista.log for select using (curavista.my('role') = 'admin' and place_id = curavista.my_place());

-- The team: only the work of its own hospital
create policy team on curavista.workspaces using (curavista.my('role') in ('admin', 'manager', 'care', 'analyst') and place_id = curavista.my_place());
create policy care on curavista.patients using (curavista.my('role') = 'care' and place_id = curavista.my_place());
create policy care on curavista.choices using (curavista.my('role') = 'care' and place_id = curavista.my_place());
create policy analyst on curavista.choices for select using (curavista.my('role') = 'analyst' and place_id = curavista.my_place());

delete from curavista.visits where ends < now();
