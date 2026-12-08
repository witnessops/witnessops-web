import "server-only";
import { createHash } from "node:crypto";
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";

const bookMount = "/data/private-books";
const stateMount = "/data/playbook-access";
const pdfPath = bookMount + "/sovereign-human-playbook/volume-i-first-edition-v7b-70686546/reader.pdf";
const pdfDigest = "706865464a858a5a9ba5af2aa23521a0f6b1415270a9b8c1bf14538f584895bc";

function unavailable(): never {
  throw new Error("Playbook storage unavailable");
}

// Kubernetes directory bind mounts expose their filesystem-relative root in field 4.
export function checkPlaybookMounts(info: string) {
  function device(path: string, root: string, mode: string) {
    const rows = info.split("\n").map(line => line.split(" ")).filter(parts => parts[4] === path);
    if (rows.length !== 1) return unavailable();
    const parts = rows[0];
    const separator = parts.indexOf("-");
    if (parts[3] !== root || !parts[5].split(",").includes(mode) ||
        separator < 6 || !["ext4", "xfs"].includes(parts[separator + 1])) return unavailable();
    return parts[2];
  }
  if (device(bookMount, "/private-books", "ro") !== device(stateMount, "/playbook-access", "rw")) unavailable();
}

export function checkedPlaybookStorage() {
  if (process.env.PLAYBOOK_PRIVATE_PDF !== pdfPath || process.env.PLAYBOOK_STATE_DIR !== stateMount) unavailable();
  checkPlaybookMounts(readFileSync("/proc/self/mountinfo", "utf8"));
  // The host preflight binds this nonsecret identifier to the encrypted volume.
  const diskId = process.env.PLAYBOOK_DISK_ID;
  if (!diskId || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(diskId)) unavailable();
  const marker = join(bookMount, ".playbook-disk-id");
  const database = join(stateMount, "access.sqlite");
  for (const path of [marker, pdfPath, database]) if (realpathSync(path) !== path) unavailable();
  if (readFileSync(marker, "utf8").trim() !== diskId) unavailable();
  const state = statSync(stateMount);
  const db = statSync(database);
  const file = statSync(pdfPath);
  const uid = process.getuid?.();
  if (!state.isDirectory() || !db.isFile() || !file.isFile() || db.nlink !== 1 ||
      file.dev !== state.dev || db.dev !== state.dev || state.uid !== uid || db.uid !== uid ||
      (state.mode & 0o777) !== 0o700 || (db.mode & 0o777) !== 0o600) unavailable();
  accessSync(stateMount, constants.W_OK | constants.X_OK);
  accessSync(database, constants.R_OK | constants.W_OK);
  const pdf = readFileSync(pdfPath);
  if (createHash("sha256").update(pdf).digest("hex") !== pdfDigest) unavailable();
  return { database, pdf };
}
