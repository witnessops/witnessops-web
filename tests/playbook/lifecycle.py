"""Loopback acceptance against built release and disposable prepare-fixture.py twin."""
import http.cookiejar
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from contextlib import contextmanager

source = Path(__file__).resolve().parents[2]
root = Path(sys.argv[1]).resolve()
assert root.parent == Path("/tmp") and root.name.startswith("playbook-fixture-")
pdf = root / "private-books/sovereign-human-playbook/volume-i-first-edition-v7b-70686546/reader.pdf"
db = root / "playbook-access/access.sqlite"
sample = (source / "tests/playbook/sample.pdf").read_bytes()
assert pdf.read_bytes() == sample and db.exists()
base = "http://127.0.0.1:3134/books/sovereign-human-playbook/"
inbox = root / "inbox"
secrets = set()
email = "local-reader@example.test"
jar = http.cookiejar.CookieJar()
reader = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

def call(endpoint, status, form=None, client=reader, ip="192.0.2.1"):
    data = urllib.parse.urlencode(form).encode() if form is not None else None
    req = urllib.request.Request(base + endpoint, data, {"X-Playbook-Request": "1", "X-Forwarded-For": ip})
    try:
        res = client.open(req, timeout=10)
    except urllib.error.HTTPError as error:
        res = error
    with res:
        assert res.status == status, (endpoint, status, res.status)
        assert "no-store" in res.headers["Cache-Control"]
        if status == 429:
            assert int(res.headers["Retry-After"]) > 0
        for cookie in jar:
            secrets.add(cookie.value)
        return res.read()

@contextmanager
def serve(web):
    env = {**os.environ, "PLAYBOOK_PRIVATE_PDF":str(pdf), "PLAYBOOK_STATE_DIR":str(db.parent),
           "PLAYBOOK_DISK_ID":"11111111-2222-4333-8444-555555555555",
           "WITNESSOPS_MAIL_PROVIDER":"file", "WITNESSOPS_MAIL_OUTPUT_DIR":str(inbox),
           "NEXT_TELEMETRY_DISABLED":"1"}
    with tempfile.TemporaryFile() as logs:
        app = web / "apps/witnessops-web"
        proc = subprocess.Popen([str(app/"node_modules/.bin/next"), "start", "-H", "127.0.0.1", "-p", "3134"],
                                env=env, cwd=app, stdout=logs, stderr=logs)
        try:
            for _ in range(100):
                assert proc.poll() is None, "test server exited"
                logs.seek(0)
                if b"Ready in" in logs.read():
                    break
                time.sleep(.15)
            else:
                raise RuntimeError("test server startup timed out")
            yield
        finally:
            proc.terminate()
            proc.wait(timeout=15)
            logs.seek(0)
            output = logs.read()
            assert all(value.encode() not in output for value in secrets | {email, "@example.test", "Synthetic Playbook transport"})
            assert not re.search(rb"(?<![0-9])[0-9]{8}(?![0-9])", output)

def issue():
    before = set(inbox.iterdir())
    call("access", 200, {"email":email})
    new, = set(inbox.iterdir()) - before
    value = re.search(r"Playbook: (\d{8})", new.read_text())[1]
    secrets.add(value)
    return value

with serve(source):
    before = set(inbox.iterdir())
    call("access", 503, {"email":email})
    call("download", 403)
    assert before == set(inbox.iterdir())
print("PASS unchanged release rejects substitute paths before sending mail")
twin = root / "web"
with serve(twin):
    code = issue()
with serve(twin):
    call("access", 200, {"code":code})
    assert call("download", 200) == sample
with serve(twin):
    assert call("download", 200) == sample
    outsider = urllib.request.build_opener()
    call("download", 403, client=outsider)
    for path in [root/"mountinfo", pdf, db, db.parent, root/"private-books/.playbook-disk-id"]:
        hidden = path.with_name(path.name + ".held")
        path.rename(hidden)
        try:
            before = set(inbox.iterdir())
            call("access", 503, {"email":email}, ip="192.0.2.2")
            call("access", 503, {"code":code}, ip="192.0.2.3")
            call("download", 503)
            assert not path.exists() and set(inbox.iterdir()) == before
        finally:
            hidden.rename(path)
    try:
        pdf.write_bytes(b"synthetic corruption")
        call("download", 503)
    finally:
        pdf.write_bytes(sample)
    assert call("download", 200) == sample
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE grants SET expires=0")
    call("download", 403)
print("PASS challenge and grant survive server restart, independent client denied, disk loss fails closed at all stages, corrupt and expired downloads denied; cache headers checked")
with sqlite3.connect(db) as conn:
    conn.execute("INSERT INTO grants VALUES ('expired-fixture', 0)")
with serve(twin):
    with sqlite3.connect(db) as conn:
        assert not conn.execute("SELECT id FROM grants WHERE id='expired-fixture'").fetchone()
    print("PASS startup retention removes expired rows without reader traffic")
    for i in range(4):
        call("access", 200 if i < 3 else 429, {"email":email})
    for i in range(11):
        call("access", 400 if i < 10 else 429, {"email":"invalid"}, ip="192.0.2.10")
with serve(twin):
    for i in range(31):
        call("access", 200 if i < 30 else 429, {"email":f"test-{i}@example.test"}, ip=f"192.0.2.{i+1}")
print("PASS source, recipient and global issuance limits; server log scan found no test addresses, codes, cookie values or PDF content")
