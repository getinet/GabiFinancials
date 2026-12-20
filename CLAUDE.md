# CLAUDE.md

## What this is

GabiFi is a shared household expense tracker for exactly two people (set with `PEOPLE`, default Alex and Sam), built as a PWA and self-hosted on a home server. It replaces an older single-file Streamlit app and stays compatible with that app's `household.db`.

Goal: keep it lightweight. The server uses only the Python standard library, and the frontend is vanilla JS with no build step and no npm dependencies. Don't add frameworks unless asked.

## Layout

- `server.py`: `ThreadingHTTPServer`. It serves `static/` and a JSON API under `/api`. `get_db()` owns the schema and in-place migrations (it checks `PRAGMA table_info` and adds what's missing), so put future schema changes there.
- `static/index.html`, `app.js`, `style.css`: the whole UI, with four tabs (Home, Add, History, Stats).
- `static/sw.js`: the service worker. It caches the app shell network-first and never caches `/api`. Bump `CACHE` when the shell file list changes.
- `Dockerfile`, `compose.yaml`: for deployment. Data lives in the `./data` volume.

## API

`GET /api/state` returns `{people, expenses, bills, settlements}` in full. Every mutation (`POST /api/<coll>`, `PUT|DELETE /api/<coll>/<id>`, where coll is `expenses|bills|settlements`) returns the same full state, and the client re-renders from it. All computation (balances, charts) happens client-side in `app.js`. Rows are addressed by SQLite `rowid` because the old DB's id columns aren't guaranteed. `GET /api/export` returns a JSON file of all data (no passwords or ids). `POST /api/import` validates every row, saves the current DB to `data/backups/before-import-*.db`, then replaces all data in one transaction, keeping users and sessions. Auth is per person. PBKDF2 password hashes live in the `users` table and are set with `python3 server.py set-password <name>` or `POST /api/password`. The session cookie is HMAC-signed with the server secret (from the `settings` table or `SECRET_KEY`) plus the person's current hash, so a password change revokes old sessions. `me` in `/api/state` is the signed-in person. `?user=<name>` (any case) pre-selects that person in the sign-in dialog; a password is still required. Paid by is always `me`, and the other person's bills are read-only. Appearance (light/system/dark) is per device in `localStorage` and works by toggling `html.dark`.

## Data rules

- Money is always integer cents in the DB and API. The UI works in whole dollars: amounts are typed as dollars and rounded (`toCents`), every figure is shown without cents (`fmt`), and a balance under 50 cents counts as square.
- Dates are `YYYY-MM-DD` strings in the browser's local time.
- `recurring_bills.variable = 1` means the amount is asked for on tap, and `amount_cents` is NULL. A fixed bill with amount 0 is also asked for on tap.
- `recurring_bills.auto = 1` (fixed, non-zero amounts only) logs the bill by itself. `auto_add()` runs inside `state()`: for each month from `auto_since` (set when auto is switched on) through the current month, it claims the month in `auto_log` and adds the expense, dated the 1st, unless one already exists. The log means a deleted auto entry never comes back. The current month comes from the server clock, or from the client's `X-Test-Date` header on a `TEST_MODE` server.
- Expenses have a `name` (the title, e.g. "Spotify") and a broad `category` taken from the shared `categories` table (House, Utilities, Kids, Medical, Food, Entertainment, Shopping, Car, Personal, Other). Users can edit the list in the app with `PUT /api/categories`; it can never be empty. Recurring bills carry a `category` too.
- A bill shows as "logged" this month if an expense exists in the current month with `payer == owner` and `name == bill name`.
- Paid by is always the person using the app (the avatar switcher), and new entries are dated today. Home has a month switcher (`viewMonth`) that goes to any month, past or future. A bill tapped while viewing another month is dated the 1st of that month. The expense sheet's Month row starts on the current month and can move to any later month (an existing expense can also keep its own month); a month other than the current one is stored as its 1st. The app never creates entries by itself, except bills the user switched to auto (see below), and never for a future month. The UI shows only the month, because the day doesn't matter.
- Older databases are upgraded in `get_db()`: the old item-name `category` moves to `name`, and `LEGACY_CATEGORY` assigns the broad category.
- Balance: `net = paidA - total/2 + (A→B payments) - (B→A payments)`. Positive means B owes A. The settle-up date is the last day of the current month.

## Run / test

```bash
python3 server.py                                   # :8080
DB_PATH=/tmp/test.db PORT=8765 python3 server.py    # throwaway DB
```

There is no test suite. Smoke-test with curl against a throwaway `DB_PATH`, and never against the live `data/household.db`.

## Test copy and test date

Run a throwaway copy with `TEST_MODE=1`. It turns on a client-side test clock: `?date=YYYY-MM-DD` pretends today is that day, and `?date=` clears it. A dashed "Test copy" bar then shows ‹ › buttons that step one month at a time. The real server never sets `TEST_MODE`, so the test clock can't run against live data.

```bash
sqlite3 data/household.db ".backup data/test-household.db"   # fresh copy of real data
TEST_MODE=1 PORT=8081 DB_PATH=data/test-household.db python3 server.py
```
