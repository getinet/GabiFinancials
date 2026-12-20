#!/usr/bin/env python3
"""GabiFi: a tiny shared-expense tracker for two people.

Standard library only. Serves the PWA from ./static and a JSON API under /api.
Run:  python3 server.py   (see README for env vars)
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import tempfile
import time
import getpass
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
DB_PATH = Path(os.environ.get("DB_PATH", ROOT / "data" / "household.db"))
HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8080"))
PEOPLE = tuple(p.strip() for p in os.environ.get("PEOPLE", "Alex,Sam").split(",") if p.strip())
TEST_MODE = os.environ.get("TEST_MODE") == "1"  # allows the client-side test date; never set on the real server
COOKIE = "gabi_session"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

DEFAULT_CATEGORIES = ["House", "Utilities", "Kids", "Medical", "Food", "Entertainment", "Shopping", "Car", "Personal", "Other"]
# One-time mapping used when an older database (where "category" held the item name) is upgraded.
LEGACY_CATEGORY = {  # common item names from the old app, mapped to a broad category on upgrade
    "mortgage": "House", "rent": "House", "home insurance": "House", "lawn maintenance": "House", "pest control": "House",
    "electricity": "Utilities", "gas": "Utilities", "water": "Utilities", "waste management": "Utilities", "internet": "Utilities", "phone": "Utilities",
    "childcare": "Kids", "school": "Kids",
    "medical insurance": "Medical", "hsa": "Medical", "pharmacy": "Medical", "groceries": "Food", "dining out": "Food",
    "streaming": "Entertainment", "spotify": "Entertainment", "netflix": "Entertainment", "amazon prime": "Entertainment",
    "amazon": "Shopping", "auto insurance": "Car", "fuel": "Car",
}
assert len(PEOPLE) == 2, "PEOPLE must name exactly two people, e.g. PEOPLE=Alex,Sam"

MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


# ---------- database ----------

def get_db():
    """Open the DB and make sure the schema is current.

    Compatible with the old Streamlit household.db: same table and column names,
    rows addressed by rowid. New columns/tables are added in place.
    """
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY,
            payer TEXT NOT NULL,
            amount_cents INTEGER NOT NULL,
            category TEXT NOT NULL,
            note TEXT,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS recurring_bills (
            id INTEGER PRIMARY KEY,
            owner TEXT NOT NULL,
            name TEXT NOT NULL,
            amount_cents INTEGER,
            variable INTEGER NOT NULL DEFAULT 0,
            UNIQUE(owner, name)
        );
        CREATE TABLE IF NOT EXISTS users (
            name TEXT PRIMARY KEY,
            salt TEXT NOT NULL,
            pw_hash TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settlements (
            id INTEGER PRIMARY KEY,
            from_person TEXT NOT NULL,
            to_person TEXT NOT NULL,
            amount_cents INTEGER NOT NULL,
            note TEXT,
            created_at TEXT NOT NULL
        );
        """
    )
    # Broad categories: one shared, ordered list the two people edit in the app.
    conn.execute("CREATE TABLE IF NOT EXISTS categories (name TEXT NOT NULL UNIQUE, position INTEGER NOT NULL)")
    if not conn.execute("SELECT 1 FROM categories").fetchone():  # the API never allows an empty list, so empty means new
        conn.executemany("INSERT INTO categories (name, position) VALUES (?,?)", [(n, i) for i, n in enumerate(DEFAULT_CATEGORIES)])
    conn.execute("DROP TABLE IF EXISTS quick_categories")
    legacy = lambda item: LEGACY_CATEGORY.get((item or "").strip().lower(), "Other")
    # expenses.name = what it was for (e.g. "Spotify"); expenses.category = the broad category.
    if "name" not in {r["name"] for r in conn.execute("PRAGMA table_info(expenses)")}:
        conn.execute("ALTER TABLE expenses ADD COLUMN name TEXT NOT NULL DEFAULT ''")
        for r in conn.execute("SELECT rowid AS rid, category FROM expenses").fetchall():
            conn.execute("UPDATE expenses SET name=?, category=? WHERE rowid=?", (r["category"], legacy(r["category"]), r["rid"]))
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(recurring_bills)")}
    if "category" not in cols:
        conn.execute("ALTER TABLE recurring_bills ADD COLUMN category TEXT NOT NULL DEFAULT 'Other'")
        for r in conn.execute("SELECT rowid AS rid, name FROM recurring_bills").fetchall():
            conn.execute("UPDATE recurring_bills SET category=? WHERE rowid=?", (legacy(r["name"]), r["rid"]))
    if "owner" not in cols:
        conn.execute(f"ALTER TABLE recurring_bills ADD COLUMN owner TEXT NOT NULL DEFAULT '{PEOPLE[0]}'")
    if "variable" not in cols:
        conn.execute("ALTER TABLE recurring_bills ADD COLUMN variable INTEGER NOT NULL DEFAULT 0")
    # auto = 1: the bill is logged by itself once a month, from auto_since (YYYY-MM) up to the current month.
    if "auto" not in cols:
        conn.execute("ALTER TABLE recurring_bills ADD COLUMN auto INTEGER NOT NULL DEFAULT 0")
    if "auto_since" not in cols:
        conn.execute("ALTER TABLE recurring_bills ADD COLUMN auto_since TEXT")
    # One row per bill and month that auto-add has handled, so a deleted auto entry never comes back.
    conn.execute("CREATE TABLE IF NOT EXISTS auto_log (bill_id INTEGER NOT NULL, month TEXT NOT NULL, PRIMARY KEY (bill_id, month))")
    conn.commit()
    return conn


class BadRequest(Exception):
    pass


def person(v):
    if v not in PEOPLE:
        raise BadRequest(f"unknown person: {v!r}")
    return v


def cents(v, allow_none=False):
    if v is None and allow_none:
        return None
    if not isinstance(v, int) or isinstance(v, bool) or v < 0 or v > 100_000_000:
        raise BadRequest("amount_cents must be a non-negative integer")
    return v


def text(v, required=True, max_len=200):
    v = (v or "").strip() if isinstance(v, (str, type(None))) else None
    if v is None:
        raise BadRequest("expected text")
    if required and not v:
        raise BadRequest("missing required text")
    return v[:max_len]


def date(v):
    if not isinstance(v, str) or not DATE_RE.match(v):
        raise BadRequest("date must be YYYY-MM-DD")
    return v


def rows(cur):
    return [dict(r) for r in cur]


def next_month(ym):
    y, m = map(int, ym.split("-"))
    return f"{y + m // 12}-{m % 12 + 1:02d}"


def auto_add(conn, month):
    """Log every auto bill for each month from its auto_since through `month` that isn't handled yet.

    Never looks past `month` (the current month), so nothing is entered ahead of time.
    """
    bills = conn.execute("SELECT rowid AS id, owner, name, category, amount_cents, auto_since FROM recurring_bills "
                         "WHERE auto = 1 AND variable = 0 AND amount_cents > 0 AND auto_since IS NOT NULL").fetchall()
    changed = False
    for b in bills:
        m, guard = b["auto_since"], 0
        while m <= month and guard < 240:
            guard += 1
            # Claim the month first: if two requests race, only the one that inserts the log row adds the expense.
            if conn.execute("INSERT OR IGNORE INTO auto_log (bill_id, month) VALUES (?,?)", (b["id"], m)).rowcount:
                changed = True
                logged = conn.execute("SELECT 1 FROM expenses WHERE payer=? AND name=? AND created_at LIKE ?",
                                      (b["owner"], b["name"], m + "-%")).fetchone()
                if not logged:
                    conn.execute("INSERT INTO expenses (payer, amount_cents, category, name, note, created_at) VALUES (?,?,?,?,?,?)",
                                 (b["owner"], b["amount_cents"], b["category"], b["name"], "", m + "-01"))
            m = next_month(m)
    if changed:
        conn.commit()


def state(conn, me, month=None):
    auto_add(conn, month or time.strftime("%Y-%m"))
    return {
        "people": PEOPLE,
        "me": me,
        "test_mode": TEST_MODE,
        "expenses": rows(conn.execute(
            "SELECT rowid AS id, payer, amount_cents, category, name, note, created_at "
            "FROM expenses ORDER BY created_at DESC, rowid DESC")),
        "bills": rows(conn.execute(
            "SELECT rowid AS id, owner, name, category, amount_cents, variable, auto "
            "FROM recurring_bills ORDER BY owner, name COLLATE NOCASE")),
        "categories": [r["name"] for r in conn.execute("SELECT name FROM categories ORDER BY position")],
        "settlements": rows(conn.execute(
            "SELECT rowid AS id, from_person, to_person, amount_cents, note, created_at "
            "FROM settlements ORDER BY created_at DESC, rowid DESC")),
    }


def expense_fields(b):
    return (person(b.get("payer")), cents(b.get("amount_cents")), text(b.get("category"), max_len=60),
            text(b.get("name"), required=False), text(b.get("note"), required=False, max_len=500), date(b.get("created_at")))


def bill_fields(b):
    variable = 1 if b.get("variable") else 0
    amount = None if variable else cents(b.get("amount_cents"))
    auto = 1 if b.get("auto") and not variable and amount else 0  # only a fixed, non-zero amount can be added automatically
    return person(b.get("owner")), text(b.get("name")), text(b.get("category"), max_len=60), amount, variable, auto


def settlement_fields(b):
    f, t = person(b.get("from_person")), person(b.get("to_person"))
    if f == t:
        raise BadRequest("from and to must differ")
    return f, t, cents(b.get("amount_cents")), text(b.get("note"), required=False), date(b.get("created_at"))


ROUTES = {
    # (method, collection): (sql, field-parser)
    ("POST", "expenses"): ("INSERT INTO expenses (payer, amount_cents, category, name, note, created_at) VALUES (?,?,?,?,?,?)", expense_fields),
    ("PUT", "expenses"): ("UPDATE expenses SET payer=?, amount_cents=?, category=?, name=?, note=?, created_at=? WHERE rowid=?", expense_fields),
    # Bills take two extra values, (auto, current month), so auto_since starts when auto is switched on.
    ("POST", "bills"): ("INSERT INTO recurring_bills (owner, name, category, amount_cents, variable, auto, auto_since) "
                        "VALUES (?,?,?,?,?,?, CASE WHEN ? THEN ? END)", bill_fields),
    ("PUT", "bills"): ("UPDATE recurring_bills SET owner=?, name=?, category=?, amount_cents=?, variable=?, auto=?, "
                       "auto_since=CASE WHEN ? THEN COALESCE(auto_since, ?) END WHERE rowid=?", bill_fields),
    ("POST", "settlements"): ("INSERT INTO settlements (from_person, to_person, amount_cents, note, created_at) VALUES (?,?,?,?,?)", settlement_fields),
    ("PUT", "settlements"): ("UPDATE settlements SET from_person=?, to_person=?, amount_cents=?, note=?, created_at=? WHERE rowid=?", settlement_fields),
}
TABLES = {"expenses": "expenses", "bills": "recurring_bills", "settlements": "settlements"}


# ---------- export / import ----------
# A plain JSON file with the household's data and nothing about sign-in: no passwords,
# no server secret, no row ids. Import replaces all data but keeps passwords and sessions.
EXPORT_FORMAT = 1
EXPORT_COLS = {
    "expenses": ("expenses", ("payer", "amount_cents", "category", "name", "note", "created_at"), expense_fields),
    "bills": ("recurring_bills", ("owner", "name", "category", "amount_cents", "variable", "auto"), bill_fields),
    "settlements": ("settlements", ("from_person", "to_person", "amount_cents", "note", "created_at"), settlement_fields),
}


def export_data(conn):
    out = {"app": "GabiFi", "format": EXPORT_FORMAT, "exported_at": time.strftime("%Y-%m-%d"), "people": list(PEOPLE),
           "categories": [r["name"] for r in conn.execute("SELECT name FROM categories ORDER BY position")]}
    for key, (table, cols, _) in EXPORT_COLS.items():
        out[key] = rows(conn.execute(f"SELECT {', '.join(cols)} FROM {table} ORDER BY rowid"))
    return out


def import_data(conn, b, month):
    if b.get("app") != "GabiFi" or b.get("format") != EXPORT_FORMAT:
        raise BadRequest("That isn't a GabiFi data file.")
    names = b.get("people")
    if not isinstance(names, list) or set(names) != set(PEOPLE):
        theirs = " and ".join(map(str, names)) if isinstance(names, list) else "other people"
        raise BadRequest(f"This file is for {theirs}, but this GabiFi is set up for {' and '.join(PEOPLE)}.")
    cats = b.get("categories")
    if not isinstance(cats, list) or not 1 <= len(cats) <= 30:
        raise BadRequest("The file's category list is missing or too long.")
    cats = list(dict.fromkeys(text(c, max_len=60) for c in cats))
    parsed = {}
    for key, (_, _, parse) in EXPORT_COLS.items():
        items = b.get(key)
        if not isinstance(items, list) or len(items) > 100_000:
            raise BadRequest(f"The file's {key} are missing.")
        try:
            parsed[key] = [parse(r) for r in items if isinstance(r, dict)]
        except BadRequest as e:
            raise BadRequest(f"A row in the file's {key} is invalid: {e}")
        if len(parsed[key]) != len(items):
            raise BadRequest(f"A row in the file's {key} is invalid.")
    # Keep a copy of what is here now, next to the database.
    backups = DB_PATH.parent / "backups"
    backups.mkdir(exist_ok=True)
    dest = sqlite3.connect(backups / f"before-import-{time.strftime('%Y%m%d-%H%M%S')}.db")
    conn.backup(dest)
    dest.close()
    with conn:  # one transaction: all or nothing
        conn.execute("DELETE FROM categories")
        conn.executemany("INSERT INTO categories (name, position) VALUES (?,?)", [(n, i) for i, n in enumerate(cats)])
        for key, (table, cols, _) in EXPORT_COLS.items():
            conn.execute(f"DELETE FROM {table}")
            conn.executemany(f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({','.join('?' * len(cols))})", parsed[key])
        conn.execute("DELETE FROM auto_log")
        conn.execute("UPDATE recurring_bills SET auto_since=? WHERE auto=1", (month,))


# ---------- auth: one password per person ----------
# Passwords are PBKDF2-hashed in the users table. A session cookie names the person and is
# signed with a server secret plus that person's current hash, so changing a password signs
# out every device that used the old one.

PBKDF2_ROUNDS = 240_000


def hash_password(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), PBKDF2_ROUNDS).hex()


def set_password(conn, name, password):
    if len(password) < 6:
        raise BadRequest("use at least 6 characters")
    salt = secrets.token_hex(16)
    conn.execute("INSERT INTO users (name, salt, pw_hash) VALUES (?,?,?) ON CONFLICT(name) DO UPDATE SET salt=excluded.salt, pw_hash=excluded.pw_hash",
                 (person(name), salt, hash_password(password, salt)))
    conn.commit()


def check_password(conn, name, password):
    row = conn.execute("SELECT salt, pw_hash FROM users WHERE name=?", (name,)).fetchone()
    return bool(row) and hmac.compare_digest(hash_password(str(password), row["salt"]), row["pw_hash"])


def server_secret(conn):
    env = os.environ.get("SECRET_KEY")
    if env:
        return env
    row = conn.execute("SELECT value FROM settings WHERE key='secret'").fetchone()
    if row:
        return row["value"]
    value = secrets.token_hex(32)
    conn.execute("INSERT INTO settings (key, value) VALUES ('secret', ?)", (value,))
    conn.commit()
    return value


def _sign(conn, idx, nonce):
    row = conn.execute("SELECT pw_hash FROM users WHERE name=?", (PEOPLE[idx],)).fetchone()
    if not row:
        return None
    msg = f"{idx}.{nonce}.{row['pw_hash']}".encode()
    return hmac.new(server_secret(conn).encode(), msg, hashlib.sha256).hexdigest()


def make_token(conn, name):
    idx, nonce = PEOPLE.index(name), secrets.token_hex(8)
    return f"{idx}.{nonce}.{_sign(conn, idx, nonce)}"


def token_user(conn, tok):
    try:
        idx, nonce, sig = tok.split(".", 2)
        idx = int(idx)
        good = _sign(conn, idx, nonce) if 0 <= idx < len(PEOPLE) else None
    except (AttributeError, ValueError):
        return None
    return PEOPLE[idx] if good and hmac.compare_digest(sig, good) else None


# ---------- HTTP ----------

class Handler(BaseHTTPRequestHandler):
    server_version = "GabiFi"

    def log_message(self, fmt, *args):
        if os.environ.get("QUIET") != "1":
            super().log_message(fmt, *args)

    # helpers
    def send(self, code, body=b"", ctype="application/json", headers=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def body(self, limit=64_000):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise BadRequest("body too large")
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            raise BadRequest("invalid JSON")
        if not isinstance(data, dict):
            raise BadRequest("expected a JSON object")
        return data

    def session_user(self, conn):
        c = cookies.SimpleCookie(self.headers.get("Cookie", ""))
        return token_user(conn, c[COOKIE].value) if COOKIE in c else None

    # dispatch
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            return self.api("GET", path)
        return self.static(path)

    def do_POST(self):
        self.api("POST", urlparse(self.path).path)

    def do_PUT(self):
        self.api("PUT", urlparse(self.path).path)

    def do_DELETE(self):
        self.api("DELETE", urlparse(self.path).path)

    def static(self, path):
        if path == "/":
            path = "/index.html"
        target = (STATIC / path.lstrip("/")).resolve()
        if STATIC not in target.parents or not target.is_file():
            target = STATIC / "index.html"  # SPA fallback
        data = target.read_bytes()
        cache = "no-cache" if target.suffix in (".html", ".js", ".css", ".webmanifest") else "max-age=86400"
        self.send(200, data, MIME.get(target.suffix, "application/octet-stream"), {"Cache-Control": cache})

    def api(self, method, path):
        parts = path.strip("/").split("/")[1:]  # drop "api"
        try:
            conn = get_db()
            try:
                if parts == ["login"] and method == "POST":
                    return self.login(conn)
                if parts == ["logout"] and method == "POST":
                    return self.send(200, {"ok": True}, headers={"Set-Cookie": f"{COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"})
                if parts == ["session"] and method == "GET":
                    ready = {r["name"] for r in conn.execute("SELECT name FROM users")}
                    return self.send(200, {"me": self.session_user(conn), "people": PEOPLE, "ready": [p for p in PEOPLE if p in ready]})
                self.user = self.session_user(conn)
                test_day = self.headers.get("X-Test-Date", "")
                self.month = test_day[:7] if TEST_MODE and DATE_RE.match(test_day) else time.strftime("%Y-%m")
                if not self.user:
                    return self.send(401, {"error": "sign in required"})
                if parts == ["password"] and method == "POST":
                    b = self.body()
                    if not check_password(conn, self.user, b.get("current", "")):
                        return self.send(403, {"error": "Your current password isn't right."})
                    set_password(conn, self.user, str(b.get("new", "")))
                    cookie = f"{COOKIE}={make_token(conn, self.user)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000"
                    return self.send(200, {"ok": True}, headers={"Set-Cookie": cookie})
                if parts == ["state"] and method == "GET":
                    return self.send(200, state(conn, self.user, self.month), headers={"Cache-Control": "no-store"})
                if parts == ["categories"] and method == "PUT":
                    # Replace the shared, ordered list of broad categories.
                    names = self.body().get("names")
                    if not isinstance(names, list) or len(names) > 30:
                        raise BadRequest("names must be a list of up to 30 categories")
                    clean = list(dict.fromkeys(text(n, max_len=60) for n in names))
                    if not clean:
                        raise BadRequest("keep at least one category")
                    conn.execute("DELETE FROM categories")
                    conn.executemany("INSERT INTO categories (name, position) VALUES (?,?)", [(n, i) for i, n in enumerate(clean)])
                    conn.commit()
                    return self.send(200, state(conn, self.user, self.month), headers={"Cache-Control": "no-store"})
                if parts == ["backup"] and method == "GET":
                    return self.backup(conn)
                if parts == ["export"] and method == "GET":
                    name = f"gabifi-{time.strftime('%Y-%m-%d')}.json"
                    return self.send(200, json.dumps(export_data(conn), indent=1), headers={
                        "Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store"})
                if parts == ["import"] and method == "POST":
                    import_data(conn, self.body(limit=20_000_000), self.month)
                    return self.send(200, state(conn, self.user, self.month), headers={"Cache-Control": "no-store"})
                if not parts or parts[0] not in TABLES:
                    return self.send(404, {"error": "not found"})

                coll, rid = parts[0], (parts[1] if len(parts) > 1 else None)
                if rid is not None and not rid.isdigit():
                    raise BadRequest("bad id")
                if method == "DELETE" and rid:
                    conn.execute(f"DELETE FROM {TABLES[coll]} WHERE rowid=?", (int(rid),))
                    if coll == "bills":
                        conn.execute("DELETE FROM auto_log WHERE bill_id=?", (int(rid),))
                elif (method, coll) in ROUTES and (method == "POST") == (rid is None):
                    sql, parse = ROUTES[(method, coll)]
                    args = parse(self.body())
                    if coll == "bills":
                        args += (args[5], self.month)
                    args += (int(rid),) if rid else ()
                    conn.execute(sql, args)
                else:
                    return self.send(405, {"error": "method not allowed"})
                conn.commit()
                return self.send(200, state(conn, self.user, self.month), headers={"Cache-Control": "no-store"})
            finally:
                conn.close()
        except BadRequest as e:
            self.send(400, {"error": str(e)})
        except sqlite3.IntegrityError as e:
            self.send(409, {"error": "already exists" if "UNIQUE" in str(e) else str(e)})

    def login(self, conn):
        b = self.body()
        name = b.get("user")
        if name not in PEOPLE or not check_password(conn, name, b.get("password", "")):
            time.sleep(0.6)  # slow down guessing
            return self.send(401, {"error": "That password didn't work."})
        cookie = f"{COOKIE}={make_token(conn, name)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000"
        self.send(200, {"ok": True, "me": name}, headers={"Set-Cookie": cookie})

    def backup(self, conn):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "backup.db"
            dest = sqlite3.connect(out)
            conn.backup(dest)
            dest.close()
            data = out.read_bytes()
        self.send(200, data, "application/vnd.sqlite3",
                  {"Content-Disposition": 'attachment; filename="household-backup.db"'})


def main():
    # python3 server.py set-password <name>   (prompts for the new password)
    if len(sys.argv) >= 2 and sys.argv[1] == "set-password":
        name = sys.argv[2] if len(sys.argv) > 2 else ""
        if name not in PEOPLE:
            sys.exit(f"usage: python3 server.py set-password <{'|'.join(PEOPLE)}>")
        pw = getpass.getpass(f"New password for {name}: ")
        if pw != getpass.getpass("Again: "):
            sys.exit("Passwords didn't match.")
        conn = get_db()
        try:
            set_password(conn, name, pw)
        except BadRequest as e:
            sys.exit(str(e))
        print(f"Password set for {name}. Any devices signed in as {name} are signed out.")
        return
    conn = get_db()
    missing = [p for p in PEOPLE if not conn.execute("SELECT 1 FROM users WHERE name=?", (p,)).fetchone()]
    conn.close()
    print(f"GabiFi on http://{HOST}:{PORT}  db={DB_PATH}  people={PEOPLE}{'  TEST MODE' if TEST_MODE else ''}")
    for p in missing:
        print(f"  ! {p} has no password yet and can't sign in. Set one with: python3 server.py set-password {p}")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
