# DSU Membership Dashboard

Manuelles Mitglieder- und Zahlungs-Tracking für das DSU-Platinum-Coaching.
Mitglieder werden von Hand eingetragen (monatlich oder alle 6 Monate). Ein Cron-Job prüft jeden Morgen, wer zahlen muss. Im Dashboard bestätigt man dann **Bezahlt** oder **Nicht bezahlt**.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres) · Vercel Cron · Zod · date-fns · lucide-react

## Ablauf

```
Mitglied anlegen ──► Status „Aktiv“, nächstes Fälligkeitsdatum wird berechnet
        │
        ▼  (Cron täglich 05:00 UTC = 06:00 Uhr deutscher Winterzeit)
Fälligkeit erreicht ──► offene Zahlung, Status „Zahlung fällig“ → Seite „Fällige Zahlungen“
        │
        ├── Bezahlt ───────► Status „Aktiv“, Fälligkeit +1 bzw. +6 Monate (Timer startet neu)
        └── Nicht bezahlt ─► Status „Nicht bezahlt“ → Seite „Nicht bezahlt“
                                  ├── Doch bezahlt ► wieder „Aktiv“, nächste Fälligkeit
                                  └── Kündigen ────► Status „Gekündigt“
```

Der Abrechnungstag bleibt stabil (z. B. Kauf am 31. → 28.02. → 31.03.).
Mit **„Jetzt prüfen“** auf der Seite „Fällige Zahlungen“ startest du die Prüfung jederzeit von Hand.

## Seiten

| Seite | Inhalt |
| --- | --- |
| `/` Übersicht | Kennzahlen, jetzt fällig, nächste 14 Tage, ausgebliebene Zahlungen |
| `/mitglieder` | Tabelle mit Suche, Statusfilter, Anlegen, Bearbeiten, Kündigen und Löschen |
| `/faellig` | Offene Zahlungen mit „Bezahlt“ und „Nicht bezahlt“ |
| `/nicht-bezahlt` | Ausgebliebene Zahlungen, Tage offen, „Doch bezahlt“, „Kündigen“ |
| `/historie` | Die letzten 200 Zahlungsentscheidungen |

## Setup

### 1. Supabase
1. Auf [supabase.com](https://supabase.com) ein neues Projekt anlegen (Region z. B. Frankfurt).
2. **SQL Editor → New query** öffnen, den Inhalt von `supabase/schema.sql` einfügen und **Run** klicken.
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
| `NEXT_PUBLIC_CURRENCY` |  | Währung der Beträge (Standard `USD`) |
