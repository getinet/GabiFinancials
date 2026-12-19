# GabiFi

A tiny installable web app (PWA) for two people to log shared household expenses and see who owes whom. One Python file using only the standard library, SQLite and plain HTML/JS. No build step and no dependencies.

## Run

```bash
python3 server.py                 # http://localhost:8080
```

Or on the home server with Docker:

```bash
docker compose up -d --build      # data persists in ./data/household.db
```

With [Dockge](https://github.com/louislam/dockge), use [deploy/dockge/compose.yaml](deploy/dockge/compose.yaml). The steps are in its comments.

## Settings (environment variables)

| Var | Default | Meaning |
| --- | --- | --- |
| `PEOPLE` | `Alex,Sam` | Exactly two names. The first one is "A" in the balance math. |
| `PORT` / `HOST` | `8080` / `0.0.0.0` | Where the server listens |
| `DB_PATH` | `./data/household.db` | SQLite file |
| `SECRET_KEY` | generated and stored in the database | Signs the sign-in cookie. Changing it signs every device out. |

## Passwords

Each person signs in with their own password. Set them once on the server. It asks you to type the password twice, and nothing is shown on screen:

```bash
python3 server.py set-password Alex
python3 server.py set-password Sam
# with Docker: docker compose exec gabi python3 server.py set-password Alex
```

Run the same command again to reset a forgotten password. Once signed in, you can also change your password from the avatar menu. Changing a password signs out that person's other devices. A device stays signed in for a year.

## Install on phones

Open the app in Safari (iOS) or Chrome (Android), sign in, then choose **Share → Add to Home Screen** or **Install app**. Light, dark or system appearance is set per device from the avatar menu.

Note: browsers only install PWAs and run service workers over **HTTPS** or on `localhost`. On a home server the easy options are:
- **Tailscale** (recommended): `tailscale serve --bg 8080` gives you an `https://<machine>.<tailnet>.ts.net` URL that only your devices can reach.
- A reverse proxy such as Caddy with a local certificate.

Over plain `http://192.168.x.x` the app still works in the browser, but it can't be installed and has no offline cache.

## Moving data over from the Streamlit app

The schema matches the old `household.db`, so you only need to copy the file:

```bash
mkdir -p data && cp /path/to/old/household.db data/household.db
```

On first start the server adds the new `settlements` table and any missing columns.

## Moving data between servers

In the avatar menu, **Download data** saves everything (expenses, recurring bills, payments and categories) as a `.json` file. **Import data…** on another GabiFi replaces all of its data with that file. Both GabiFi copies must use the same two names in `PEOPLE`. Passwords and sign-ins on the receiving copy stay as they are, and it saves a backup of what it had in `data/backups/` before importing. The file holds no passwords.

## Backups

On the Stats tab, use **Download backup**, or fetch `GET /api/backup`. You can also copy `data/household.db` while the server is stopped.

## Testing future months

Start a test copy on your own data, then open `http://localhost:8081`. The copy includes the passwords that existed when you made it. The dashed bar at the top lets you step forward or back a month. You can also add `?date=2027-01-15` to the address. Anything you log there goes into `data/test-household.db` and doesn't touch your real data.

```bash
sqlite3 data/household.db ".backup data/test-household.db"
TEST_MODE=1 PORT=8081 DB_PATH=data/test-household.db python3 server.py
```
