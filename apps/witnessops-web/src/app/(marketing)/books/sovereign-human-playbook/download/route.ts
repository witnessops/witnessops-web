import { checkedPlaybookStorage } from "@/lib/server/playbook-storage";
import type { NextRequest } from "next/server";
import { bookCookie, hasBookAccess } from "@/lib/server/playbook-access";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, noarchive" };
export async function GET(request: NextRequest) {
  const grant = request.cookies.get(bookCookie)?.value;
  if (!grant) return new Response(null, { status: 403, headers });
  let bytes: Buffer;
  try {
    const storage = checkedPlaybookStorage();
    if (!hasBookAccess(storage.database, grant)) return new Response(null, { status: 403, headers });
    bytes = storage.pdf;
  } catch {
    return new Response("Playbook temporarily unavailable.", { status: 503, headers });
  }
  return new Response(new Uint8Array(bytes), { headers: {
    ...headers, "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="WitnessOps_Sovereign_Human_Playbook_Volume_I-First_Edition.pdf"',
  } });
}
