import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { afterEach, beforeEach } from "node:test";
import { _resetAllStores } from "@witnessops/config/rate-limit";

import { POST } from "./route";

const origin = "https://witnessops.com";
const endpoint = origin + "/api/automation/quote";
const environment = { ...process.env };
let base: string;
let store: string;
let mailbox: string;

beforeEach(async () => {
  _resetAllStores();
  base = await mkdtemp(path.join(os.tmpdir(), "automation-quote-"));
  store = path.join(base, "store");
  mailbox = path.join(base, "out");
  Object.assign(process.env, {
    WITNESSOPS_TOKEN_STORE_DIR: store,
    WITNESSOPS_MAIL_OUTPUT_DIR: mailbox,
    WITNESSOPS_MAIL_PROVIDER: "file",
    WITNESSOPS_MAILBOX_ENGAGE: "operator@example.org",
    WITNESSOPS_TOKEN_FROM_EMAIL: "sender@example.org",
  });
});

afterEach(async () => {
  for (const key of ["VERIFY_BASE_URL", "TOKEN_STORE_DIR", "MAIL_OUTPUT_DIR", "MAIL_PROVIDER", "MAILBOX_ENGAGE", "TOKEN_FROM_EMAIL"]) {
    const name = "WITNESSOPS_" + key;
    if (environment[name] === undefined) delete process.env[name];
    else process.env[name] = environment[name];
  }
  _resetAllStores();
  await rm(base, { recursive: true, force: true });
});

function quote() {
  return {
    requestId: randomUUID(), locale: "pl", topic: "2",
    email: "fictional@example.org", need: "Połącz dwa arkusze <tag> & <tag>.",
    systems: "Synthetic sheets", timing: "Za miesiąc",
  };
}

function post(payload: unknown, extra: Record<string, string> = {}, url = endpoint) {
  return POST(new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json; charset=utf-8", ...extra },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  }));
}

function recordPath(id: string) {
  return path.join(store, "automation-quotes", id + ".json");
}

test("one operator notification and one private record, with no review or customer mail", async () => {
  const body = quote();
  const response = await post(body);
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const receipt = { ok: true, requestId: body.requestId, status: "accepted" };
  assert.deepEqual(await response.json(), receipt);
  const replay = await post({ ...body });
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), receipt);
  assert.equal((await post({ ...body, timing: "Today" })).status, 409);

  const files = await readdir(mailbox);
  assert.equal(files.length, 1);
  const message = await readFile(path.join(mailbox, files[0]), "utf8");
  assert.match(message, /^To: operator@example\.org$/m);
  assert.match(message, /^X-WitnessOps-Message-Class: internal_notification$/m);
  assert.doesNotMatch(message, /^Reply-To:|^Cc:|^Bcc:/im);
  assert.ok(!message.split("\n\n")[0].includes(body.email));
  assert.match(message, /&lt;tag&gt; &amp; &lt;tag&gt;/);
  for (const value of Object.values(body)) {
    if (value !== body.topic) assert.ok(message.includes(value));
  }
  assert.deepEqual(await readdir(store), ["automation-quotes"]);
  const file = recordPath(body.requestId);
  const raw = await readFile(file, "utf8");
  const saved = JSON.parse(raw);
  assert.equal(saved.provider, "file");
  assert.equal(saved.providerMessageId + ".eml", files[0]);
  assert.equal(saved.status, "accepted");
  assert.ok(Number.isFinite(Date.parse(saved.providerAcceptedAt)));
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  for (const value of [body.email, body.need, body.systems, body.timing]) {
    assert.ok(!raw.includes(value));
  }
});

test("simultaneous English requests share a single accepted send", async () => {
  const body = { ...quote(), locale: "en", topic: "", systems: "", timing: "", need: "Create a weekly report." };
  const responses = await Promise.all(Array.from({ length: 5 }, () => post(body)));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 200, 200, 200, 201]);
  assert.equal((await readdir(mailbox)).length, 1);
});

test("an uncertain provider outcome cannot silently retry or claim acceptance", async () => {
  const body = quote();
  const blocked = path.join(base, "not-a-directory");
  await writeFile(blocked, "");
  process.env.WITNESSOPS_MAIL_OUTPUT_DIR = blocked;
  const failure = await post(body);
  assert.equal(failure.status, 503);
  assert.deepEqual(await failure.json(), { ok: false, code: "DELIVERY_UNCONFIRMED" });
  assert.equal(JSON.parse(await readFile(recordPath(body.requestId), "utf8")).status, "pending");
  process.env.WITNESSOPS_MAIL_OUTPUT_DIR = mailbox;
  assert.equal((await post(body)).status, 503);
  assert.equal((await post({ ...body, topic: "1" })).status, 409);
  await assert.rejects(stat(mailbox), { code: "ENOENT" });
});

test("unavailable storage and malformed records both fail closed", async () => {
  const body = quote();
  delete process.env.WITNESSOPS_TOKEN_STORE_DIR;
  assert.equal((await post(body)).status, 503);
  process.env.WITNESSOPS_TOKEN_STORE_DIR = store;
  assert.equal((await post(body)).status, 201);
  await writeFile(recordPath(body.requestId), '{"status":"accepted"}');
  assert.equal((await post(body)).status, 503);
  assert.equal((await readdir(mailbox)).length, 1);
});

test("origin, host, JSON type, malformed JSON and streamed body size are checked", async () => {
  const body = quote();
  const invalidHeaders: Record<string, string>[] = [
    { origin: "null" }, { origin: "" }, { origin: "https://other.example" },
    { host: "other.example" }, { "sec-fetch-site": "cross-site" },
  ];
  for (const extra of invalidHeaders) {
    assert.equal((await post(body, extra)).status, 403);
  }
  assert.equal((await post(body, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post(" ".repeat(13 * 1024))).status, 413);
  assert.equal((await post(body, { "content-length": "65536" })).status, 413);
  assert.deepEqual(await readdir(base), []);
  const internal = "http://127.0.0.1:3000/api/automation/quote";
  assert.equal((await post(body, { host: "witnessops.com" }, internal)).status, 201);
});

test("rejects malformed or oversized fields and any client-selected recipient", async () => {
  const badFields = [
    { email: "missing-domain" }, { email: "sender@example.org\r\n" },
    { email: "x".repeat(150) + "@example.org" },
    { need: " " }, { need: "x".repeat(1001) }, { systems: "x".repeat(141) },
    { timing: "x".repeat(101) }, { locale: "de" }, { topic: "3" },
    { requestId: "../other" }, { to: "other@example.org" }, { intent: "review" },
  ];
  for (const [index, fields] of badFields.entries()) {
    const response = await post({ ...quote(), ...fields }, { "x-real-ip": `192.0.2.${index + 1}` });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { ok: false, code: "INVALID_QUOTE" });
  }
  assert.deepEqual(await readdir(base), []);
});

test("per-address admission does not suppress replays of accepted requests", async () => {
  const first = quote();
  for (const body of [first, quote(), quote()]) assert.equal((await post(body)).status, 201);
  const limited = await post(quote());
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal((await post(first)).status, 200);
  assert.equal((await readdir(mailbox)).length, 3);
});

test("the public request limit also covers malformed JSON", async () => {
  for (let i = 0; i < 10; i++) assert.equal((await post("{")).status, 400);
  assert.equal((await post(quote())).status, 429);
  assert.deepEqual(await readdir(base), []);
});

test("configured stage and public origins require matching hosts through a reverse proxy", async () => {
  const internal = "http://localhost:3000/api/automation/quote";
  process.env.WITNESSOPS_VERIFY_BASE_URL = "http://127.0.0.1:3000";
  const proxy = { origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" };
  assert.equal((await post(quote(), proxy, internal)).status, 201);
  assert.equal((await post(quote(), { ...proxy, host: "localhost:3000" }, internal)).status, 403);
  assert.equal((await post(quote(), { origin: "https://elsewhere.test", host: "elsewhere.test" }, internal)).status, 403);
  process.env.WITNESSOPS_VERIFY_BASE_URL = "https://witnessops.com";
  assert.equal((await post(quote(), proxy, internal)).status, 403);
});
