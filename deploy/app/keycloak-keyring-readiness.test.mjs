import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { verifyKeycloakKeyring } from "./keycloak-keyring-readiness.mjs";

function fixture(action) {
  const directory = mkdtempSync(join(tmpdir(), "wops-keyring-readiness-"));
  const file = join(directory, "keyring.json");
  try {
    writeFileSync(file, JSON.stringify({
      active: "current",
      keys: { current: Buffer.alloc(32, 7).toString("base64") },
    }), { mode: 0o600 });
    action(file, directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("accepts an exact private keyring owned by the runtime uid", () => {
  fixture((file) => assert.doesNotThrow(() => verifyKeycloakKeyring(file)));
});

test("rejects unreadable shape, loose mode, symlink and wrong runtime owner", () => {
  fixture((file, directory) => {
    writeFileSync(file, "{}", { mode: 0o600 });
    assert.throws(() => verifyKeycloakKeyring(file), /readiness failed/);
    writeFileSync(file, JSON.stringify({ active: "current", keys: { current: Buffer.alloc(32).toString("base64") } }), { mode: 0o600 });
    chmodSync(file, 0o640);
    assert.throws(() => verifyKeycloakKeyring(file), /readiness failed/);
    chmodSync(file, 0o600);
    const link = join(directory, "link.json");
    symlinkSync(file, link);
    assert.throws(() => verifyKeycloakKeyring(link), /readiness failed/);
    assert.throws(() => verifyKeycloakKeyring(file, (process.getuid?.() ?? 0) + 1), /readiness failed/);
  });
});
