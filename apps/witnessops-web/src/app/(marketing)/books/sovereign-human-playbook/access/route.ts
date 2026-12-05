import { checkedPlaybookStorage } from "@/lib/server/playbook-storage";
import { NextRequest, NextResponse } from "next/server";
import { normalizedEmailSchema } from "@/lib/token-contract";
import { enforcePublicIntakeRateLimit, enforcePublicIssuanceRateLimits } from "@/lib/server/public-intake-rate-limit";
import { readBoundedRequestText, RequestBodyTooLargeError } from "@/lib/server/bounded-request-body";
import { sendVerificationEmail } from "@/lib/server/send-verification-email";
import { accessSeconds, hasBookAccess, bookCookie, challengeCookie, challengeSeconds, makeChallenge, redeemChallenge } from "@/lib/server/playbook-access";
import { PLAYBOOK_ROUTE } from "@/lib/playbook-route";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, noarchive" } });
}

export async function POST(request: NextRequest) {
  const limited = enforcePublicIntakeRateLimit(request, "playbook-access");
  if (limited) return limited;
  if (request.headers.get("sec-fetch-site") === "cross-site" || request.headers.get("x-playbook-request") !== "1") return reply({}, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return reply({}, 415);
  let form: URLSearchParams;
  try {
    form = new URLSearchParams(await readBoundedRequestText(request, 2048));
  } catch (error) {
    return reply({}, error instanceof RequestBodyTooLargeError ? 413 : 400);
  }
  try {
    return await handleForm(request, form, checkedPlaybookStorage().database);
  } catch {
    return reply({ error: "Playbook temporarily unavailable." }, 503);
  }
}

async function handleForm(request: NextRequest, form: URLSearchParams, database: string) {
  const cookie = { path: PLAYBOOK_ROUTE, httpOnly: true, sameSite: "lax" as const, secure: request.nextUrl.protocol === "https:" };
  const id = request.cookies.get(challengeCookie)?.value;
  if (form.has("code")) {
    const grant = redeemChallenge(database, id, form.get("code") ?? "");
    if (!grant) return reply({ error: "The code is incorrect or expired. Try again or request another code." }, 400);
    const result = reply({ verified: true });
    result.cookies.set(bookCookie, grant, { ...cookie, maxAge: accessSeconds });
    result.cookies.set(challengeCookie, "", { ...cookie, maxAge: 0 });
    return result;
  }
  const email = normalizedEmailSchema.safeParse(form.get("email"));
  if (!email.success || email.data.length > 254) return reply({ error: "Enter a valid email address." }, 400);
  const throttled = enforcePublicIssuanceRateLimits(email.data, "playbook-code");
  if (throttled) return throttled;
  try {
    const challenge = makeChallenge(database, id);
    const delivery = await sendVerificationEmail({ to: email.data, subject: "Your WitnessOps playbook code",
      text: `Enter this code to download The Sovereign Human Playbook: ${challenge.code}\nIt expires in 10 minutes. If you did not request the book, you can ignore this email.`,
      messageClass: "transactional" });
    const result = reply({ sent: true, localMailbox: delivery.provider === "file" });
    result.cookies.set(challengeCookie, challenge.id, { ...cookie, maxAge: challengeSeconds });
    return result;
  } catch {
    return reply({ error: "We couldn’t send the code. Please try again later." }, 503);
  }
}

export function GET(request: NextRequest) {
  try {
    const grant = request.cookies.get(bookCookie)?.value;
    return reply({ verified: !!grant && hasBookAccess(checkedPlaybookStorage().database, grant) });
  } catch {
    return reply({ verified: false }, 503);
  }
}
