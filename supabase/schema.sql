-- DSU Membership Dashboard – Datenbank-Schema (komplett, für neue Projekte)
-- In Supabase: SQL Editor → New query → alles einfügen → Run
-- Bestehende Projekte: stattdessen die Dateien in supabase/migrations/ ausführen.

create extension if not exists pgcrypto;

do $$ begin
  create type billing_interval as enum ('monthly', 'semiannual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type member_status as enum ('active', 'due', 'unpaid', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending', 'paid', 'unpaid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type program as enum ('platinum', 'gold');
exception when duplicate_object then null; end $$;

-- Mitglieder
create table if not exists public.members (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  email              text not null,
  phone              text,
  budget             text,
  program            program not null default 'platinum',
  amount             numeric(10, 2),            -- Betrag pro Rate
  currency           text not null default 'USD',
  installments_total smallint default 2,       -- null = laufende Renewal-Membership
  membership         text check (membership in ('monthly', 'semiannual')),
  renewed_at         date,
  installments_paid  smallint not null default 0,
  billing_interval   billing_interval not null default 'monthly',
  billing_day        smallint not null check (billing_day between 1 and 31),
  start_date         date not null,
  next_due_date      date not null,
  status             member_status not null default 'active',
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists members_status_due_idx on public.members (status, next_due_date);

-- Zahlungen (eine Zeile pro Rate)
create table if not exists public.payments (
  id             uuid primary key default gen_random_uuid(),
  member_id      uuid not null references public.members (id) on delete cascade,
  due_date       date not null,
  amount         numeric(10, 2),
  currency       text not null default 'USD',
  installment_no smallint,
  status         payment_status not null default 'pending',
  resolved_at    timestamptz,
  created_at     timestamptz not null default now(),
  unique (member_id, due_date)
);

create index if not exists payments_status_idx on public.payments (status, due_date);

-- Sicherheit: RLS an, KEINE Policies.
-- → Mit dem öffentlichen Publishable/Anon-Key kommt niemand an die Daten.
-- → Nur der Server der App (Secret Key) darf lesen und schreiben.
alter table public.members  enable row level security;
alter table public.payments enable row level security;

-- Rechte: Neue Supabase-Projekte vergeben keine automatischen Tabellenrechte mehr.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.members  to service_role;
grant select, insert, update, delete on public.payments to service_role;
revoke all on public.members, public.payments from anon, authenticated;
