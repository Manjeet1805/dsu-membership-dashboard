# DSU Membership Dashboard

Manuelles Mitglieder- und Raten-Tracking für das DSU-Coaching.
Beim Anlegen wählt man nur das Programm. Der Ratenplan ist fest und kann nicht geändert werden:

| Programm | Raten | Währung |
| --- | --- | --- |
| Platinum | 2 × 900 (monatlich) | USD |
| Gold | 4 × 875 (monatlich) | USD |

Optional „Komplett bezahlt“: der volle Betrag auf einmal, der Member ist sofort abgeschlossen.

**Renewal:** Nach Ende des Programms (abgeschlossen oder gekündigt) kann ein Member über „Renew“ als fortlaufende Membership weiterlaufen:

| Membership | Zahlung |
| --- | --- |
| Monthly | $167 jeden Monat |
| 6-Month | $617 alle 6 Monate |

Memberships laufen ohne Ende, bis jemand gekündigt wird.

**Kundenwert:** Pro Member wird angezeigt, was er insgesamt schon bezahlt hat. Die Liste lässt sich danach sortieren, ab $3,000 gilt ein Kunde als **VIP**.

Programme, Memberships und die VIP-Schwelle stehen in `src/lib/programs.ts`.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres) · Vercel Cron · Zod · date-fns · lucide-react · Sprachen EN/DE

## Ablauf

```
Mitglied anlegen (Programm + Startdatum) ──► 1. Rate fällig 1 Monat nach Start
        │
        ▼  (Cron täglich 05:00 UTC)
Fälligkeit erreicht ──► Status „Zahlung fällig“ → Seite „Fällige Zahlungen“
        │
        ├── Bezahlt ───────► Raten +1 → nächste Rate +1 Monat
        │                    nach der letzten Rate: Status „Abgeschlossen“
        └── Nicht bezahlt ─► Status „Nicht bezahlt“ → „Doch bezahlt“ oder „Kündigen“
```

## Seiten

| Seite | Inhalt |
| --- | --- |
| `/` Übersicht | Kennzahlen, jetzt fällig, nächste 14 Tage, ausgebliebene Zahlungen |
| `/members` | Tabelle mit Suche, Statusfilter, Anlegen, Bearbeiten, Kündigen und Löschen |
| `/due` | Offene Zahlungen mit „Bezahlt“ und „Nicht bezahlt“ |
| `/unpaid` | Ausgebliebene Zahlungen, Tage offen, „Doch bezahlt“, „Kündigen“ |
| `/history` | Die letzten 200 Zahlungsentscheidungen |

## Setup

### 1. Supabase
1. Auf [supabase.com](https://supabase.com) ein neues Projekt anlegen (Region z. B. Frankfurt).
2. **SQL Editor → New query** öffnen, den Inhalt von `supabase/schema.sql` einfügen und **Run** klicken.
   Bei einem Projekt, das schon eine ältere Version des Schemas hat, stattdessen `supabase/migrations/002_programs.sql` ausführen.
3. Unter **Project Settings → API** die Project-URL und den **Secret Key** kopieren.

> RLS ist aktiv, es gibt aber keine Policies. Die Daten sind also nur über den Secret Key erreichbar, und den kennt nur der Server.

### 2. Lokal starten
```bash
cp .env.example .env.local   # Werte eintragen
npm install
npm run dev                  # http://localhost:3000
```

### 3. Vercel
1. Repo auf GitHub pushen und in Vercel importieren.
2. Unter **Settings → Environment Variables** alle Werte aus `.env.example` eintragen, auch `CRON_SECRET`.
3. Deployen. Der Cron-Job aus `vercel.json` wird automatisch aktiviert (**Settings → Cron Jobs**).

Im Hobby-Tarif läuft der Cron 1x täglich, und die genaue Minute innerhalb der Stunde kann schwanken. Für diesen Zweck reicht das.
Der tägliche Aufruf hält außerdem das kostenlose Supabase-Projekt aktiv. Gratis-Projekte pausieren nach ein paar Tagen ohne Zugriff.

## Tests

```bash
npm test          # alle Unit-Tests einmal
npm run test:watch
```

Die Tests (Vitest) prüfen die Zahlungslogik mit einem In-Memory-Store statt Supabase und einem simulierten Datum:
Anlegen (Platinum/Gold), Cron erkennt Fälligkeiten (auch verspätet, keine Duplikate), Bezahlt/Nicht bezahlt/Doch bezahlt,
kompletter Ratenplan bis „Abgeschlossen“, Monatsende/Schaltjahr sowie den Schutz des Cron-Endpoints.

### Cron lokal testen
```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/check-due
```

## Umgebungsvariablen

| Variable | Pflicht | Beschreibung |
| --- | --- | --- |
| `SUPABASE_URL` | ✓ | Project-URL |
| `SUPABASE_SECRET_KEY` | ✓ | Secret Key / service_role (nur serverseitig) |
| `DASHBOARD_PASSWORD` | ✓ | Gemeinsames Login-Passwort |
| `SESSION_SECRET` | ✓ | Mind. 32 Zeichen, signiert das Login-Cookie |
| `CRON_SECRET` | ✓ | Schützt `/api/cron/check-due` |
| `APP_TIMEZONE` |  | Zeitzone für „heute“ (Standard `Europe/Berlin`) |
