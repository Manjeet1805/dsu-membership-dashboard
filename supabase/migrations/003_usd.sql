-- Migration 003: Alle Beträge in USD statt EUR (Zahlen bleiben gleich)
-- Einmal im Supabase SQL Editor ausführen.
update public.members  set currency = 'USD' where currency <> 'USD';
update public.payments set currency = 'USD' where currency <> 'USD';
