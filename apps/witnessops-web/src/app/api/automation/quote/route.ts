import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { getMailboxConfig } from "@/lib/mailboxes";
import {
  readBoundedRequestJson,
  RequestBodyTooLargeError,
} from "@/lib/server/bounded-request-body";
import { withFilesystemLock } from "@/lib/server/filesystem-lock";
import {
  enforcePublicIntakeRateLimit,
  enforcePublicIssuanceRateLimits,
} from "@/lib/server/public-intake-rate-limit";
import { sendMail } from "@/lib/server/send-verification-email";
import { getConfiguredEnvPath } from "@/lib/server/storage-config";

export const runtime = "nodejs";

const operation = "automation-quote";
const headers = { "Cache-Control": "no-store" };
const topicLabels = {
  "": "Other workflow",
  "0": "Enquiries and draft replies",
  "1": "Appointment reminders",
  "2": "Reports and data merging",
};
const singleLine = (limit: number) =>
  z.string().max(limit).regex(/^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}]*$/u).trim();
const quoteSchema = z.object({
  requestId: z.string().uuid().toLowerCase(),
  email: singleLine(160).email(),
  need: z.string().max(1000).trim().min(1)
    .refine((value) => !/[\p{Cc}\p{Cs}]/u.test(value.replace(/[\t\n\r]/g, ""))),
  systems: singleLine(140).default(""),
  timing: singleLine(100).default(""),
  locale: z.enum(["en", "pl"]),
  topic: z.enum(["", "0", "1", "2"]),
}).strict();
type Quote = z.infer<typeof quoteSchema>;

const reservationSchema = z.object({
  requestId: z.string().uuid(),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: z.string().datetime(),
});
const recordSchema = z.discriminatedUnion("status", [
  reservationSchema.extend({ status: z.literal("pending") }).strict(),
  reservationSchema.extend({
    status: z.literal("accepted"),
    provider: z.string().min(1),
    providerAcceptedAt: z.string().datetime(),
    providerMessageId: z.string().nullable(),
  }).strict(),
]);

function failure(status: number, code: string) {
  return Response.json({ ok: false, code }, { status, headers });
}

function accepted(requestId: string, status: 200 | 201) {
  return Response.json({ ok: true, requestId, status: "accepted" }, { status, headers });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!origin || (site && site !== "same-origin")) return false;
  const url = new URL(request.url);
  const host = request.headers.get("host")?.toLowerCase() ?? url.host;
  // The public origin and the Host must agree even if Next sees an internal bind address.
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (origin === "https://witnessops.com" || origin === "https://www.witnessops.com") {
    return new URL(origin).host === host;
  }
  const base = process.env.WITNESSOPS_VERIFY_BASE_URL;
  if (!base) return false;
  try {
    const expected = new URL(base);
    if (expected.protocol !== "https:" &&
        !(expected.protocol === "http:" && expected.hostname === "127.0.0.1" &&
          process.env.WITNESSOPS_MAIL_PROVIDER === "file")) return false;
    return expected.origin === origin && expected.host === host;
  } catch { return false; }
}

async function syncDirectory(directory: string) {
  const handle = await open(directory, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function previousRecord(file: string) {
  try {
    return recordSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function notifyOperator(quote: Quote) {
  const text = [
    "Automation quote enquiry. The contact address is unverified.",
    `Reference: ${quote.requestId}`,
    `Language: ${quote.locale}`,
    `Task: ${topicLabels[quote.topic]}`,
    `Contact: ${quote.email}`,
    `Systems: ${quote.systems || "Unspecified"}`,
    `Timing: ${quote.timing || "Unspecified"}`,
    "",
    "Description supplied by the visitor",
    quote.need,
  ].join("\n");
  // Keep the visitor's address and description out of all mail headers.
  return sendMail({
    to: getMailboxConfig().engage,
    subject: `Automation quote request ${quote.requestId}`,
    deliveryAttemptId: quote.requestId,
    messageClass: "internal_notification",
    text,
    html: `<pre style="white-space:pre-wrap">${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</pre>`,
  });
}

async function submit(quote: Quote) {
  const root = getConfiguredEnvPath(["WITNESSOPS_TOKEN_STORE_DIR"], "Automation quote store");
  if (!root?.trim()) return failure(503, "STORE_UNAVAILABLE");
  const directory = path.join(root, "automation-quotes");
  const file = path.join(directory, `${quote.requestId}.json`);
  const digest = createHash("sha256").update(JSON.stringify(quote)).digest("hex");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  return withFilesystemLock({
    lockPath: `${file}.lock`, description: "automation quote",
  }, async () => {
    const previous = await previousRecord(file);
    if (previous) {
      if (previous.requestId !== quote.requestId || previous.digest !== digest) {
        return failure(409, "REQUEST_ID_CONFLICT");
      }
      return previous.status === "accepted"
        ? accepted(quote.requestId, 200)
        : failure(503, "DELIVERY_UNCONFIRMED");
    }

    const limited = enforcePublicIssuanceRateLimits(quote.email, operation);
    if (limited) return limited;
    const reservation = { requestId: quote.requestId, digest, createdAt: new Date().toISOString() };
    const exclusive = { flag: "wx", mode: 0o600, flush: true } as const;
    // A crash after provider acceptance must never trigger automatic re-delivery.
    // Incomplete or pending records require operator reconciliation by reference.
    await writeFile(file, JSON.stringify({ ...reservation, status: "pending" }), exclusive);
    await syncDirectory(root);
    await syncDirectory(directory);
    const delivery = await notifyOperator(quote);
    const record = recordSchema.parse({ ...reservation, ...delivery, status: "accepted" });
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(record), exclusive);
    await rename(temp, file);
    await syncDirectory(directory);
    return accepted(quote.requestId, 201);
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure(403, "ORIGIN_REJECTED");
  const limited = enforcePublicIntakeRateLimit(request, operation);
  if (limited) return limited;
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "JSON_REQUIRED");
  }
  let raw: unknown;
  try {
    raw = await readBoundedRequestJson(request, 12 * 1024);
  } catch (error) {
    return error instanceof RequestBodyTooLargeError
      ? failure(413, "BODY_TOO_LARGE")
      : failure(400, "INVALID_JSON");
  }
  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) return failure(400, "INVALID_QUOTE");
  try {
    return await submit(parsed.data);
  } catch {
    return failure(503, "DELIVERY_UNCONFIRMED");
  }
}
