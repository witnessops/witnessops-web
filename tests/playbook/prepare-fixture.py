"""Generate a disposable test checkout and synthetic disk files. No device mounts."""
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

source = Path(__file__).resolve().parents[2]
root = Path(tempfile.mkdtemp(prefix="playbook-fixture-"))
web = root / "web"
subprocess.run(["git", "clone", "--quiet", "--local", "--single-branch", str(source), str(web)], check=True)
books = root / "private-books"
state = root / "playbook-access"
pdf = books / "sovereign-human-playbook/volume-i-first-edition/reader.pdf"
pdf.parent.mkdir(parents=True)
shutil.copyfile(source / "tests/playbook/sample.pdf", pdf)
state.mkdir(mode=0o700)
(state / "access.sqlite").touch(mode=0o600)
(root / "inbox").mkdir(mode=0o700)
marker = "11111111-2222-4333-8444-555555555555"
(books / ".playbook-disk-id").write_text(marker)
mounts = root / "mountinfo"
mounts.write_text(f"51 20 8:16 /private-books {books} ro - ext4 /dev/fixture rw\n52 20 8:16 /playbook-access {state} rw - ext4 /dev/fixture rw\n")
storage = web / "apps/witnessops-web/src/lib/server/playbook-storage.ts"
code = storage.read_text()
for old, new in [
    ('"/data/private-books"', f'"{books}"'),
    ('"/data/playbook-access"', f'"{state}"'),
    ('"/proc/self/mountinfo"', f'"{mounts}"'),
    ("c3dc327369ff6bd95012285f407a80e58f55d2b7f2ad2fec32ba81b3b78250bc", hashlib.sha256(pdf.read_bytes()).hexdigest()),
]:
    if code.count(old) != 1:
        raise ValueError("fixture source contract changed")
    code = code.replace(old, new)
storage.write_text(code)
(root / "env").write_text(f"""export PLAYBOOK_PRIVATE_PDF={pdf}
export PLAYBOOK_STATE_DIR={state}
export PLAYBOOK_TEST_STATE={state}
export PLAYBOOK_DISK_ID={marker}
export WITNESSOPS_MAIL_PROVIDER=file
export PLAYBOOK_TEST_INBOX={root}/inbox
export WITNESSOPS_MAIL_OUTPUT_DIR={root}/inbox
""")
print(root)
