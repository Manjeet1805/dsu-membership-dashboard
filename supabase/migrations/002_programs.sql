-- Migration 002: Programme Platinum/Gold mit festen Ratenplänen
-- Einmal im Supabase SQL Editor ausführen (für Projekte, die schema.sql schon vor diesem Update hatten).

do $$ begin
  create type program as enum ('platinum', 'gold');
exception when duplicate_object then null; end $$;

alter type member_status add value if not exists 'completed';

alter table public.members
  add column if not exists program            program  not null default 'platinum',
  add column if not exists currency           text     not null default 'USD',
  add column if not exists installments_total smallint not null default 2,
  add column if not exists installments_paid  smallint not null default 0;

alter table public.payments
  add column if not exists currency       text not null default 'USD',
  add column if not exists installment_no smallint;

grant select, insert, update, delete on public.members  to service_role;
grant select, insert, update, delete on public.payments to service_role;
