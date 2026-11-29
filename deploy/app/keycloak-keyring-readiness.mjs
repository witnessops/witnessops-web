import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";

const MAX_FILE_BYTES = 65_536;
const KEY_ID = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;

function fail() {
  throw new Error("Keycloak keyring readiness failed");
}

function exactObject(value, fields) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === fields.length
    && fields.every((field) => Object.hasOwn(value, field));
}

export function verifyKeycloakKeyring(path, runtimeUid = process.getuid?.()) {
  if (!path || runtimeUid === undefined) fail();
  let descriptor;
  let source;
  try {
    descriptor = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    const info = fstatSync(descriptor);
    const mode = info.mode & 0o777;
    if (!info.isFile() || info.nlink !== 1 || info.uid !== runtimeUid
      || (mode !== 0o400 && mode !== 0o600)
      || info.size < 1 || info.size > MAX_FILE_BYTES) fail();
    source = readFileSync(descriptor, "utf8");
    if (Buffer.byteLength(source) > MAX_FILE_BYTES) fail();
  } catch {
    fail();
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }

  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    fail();
  }
  if (!exactObject(parsed, ["active", "keys"]) || !KEY_ID.test(parsed.active)
    || parsed.keys === null || typeof parsed.keys !== "object" || Array.isArray(parsed.keys)) fail();
  const entries = Object.entries(parsed.keys);
  if (entries.length < 1 || entries.length > 8) fail();
  for (const [id, encoded] of entries) {
    if (!KEY_ID.test(id) || typeof encoded !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) fail();
    const key = Buffer.from(encoded, "base64");
    if (key.length !== 32 || key.toString("base64") !== encoded) fail();
  }
  if (!Object.hasOwn(parsed.keys, parsed.active)) fail();
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  verifyKeycloakKeyring(process.env.WITNESSOPS_KEYCLOAK_TOKEN_KEYRING_FILE);
}
