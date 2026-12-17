-- Migration 004: Renewal-Memberships (monatlich / alle 6 Monate, fortlaufend)
-- Einmal im Supabase SQL Editor ausführen.

alter table public.members
  add column if not exists membership text check (membership in ('monthly', 'semiannual')),
  add column if not exists renewed_at date;

-- null = laufende Membership ohne festes Ende
alter table public.members alter column installments_total drop not null;
