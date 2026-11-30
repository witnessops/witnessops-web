import { localResearchPreviewEnabled } from '@/lib/research';
import records from './records.json';

export const dynamic = 'force-dynamic';
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export function GET(request: Request): Response {
  if (!localResearchPreviewEnabled()) return new Response(null, { status: 404, headers });
  const keys = new URL(request.url).searchParams.getAll('record');
  if (keys.length > 1) return new Response(null, { status: 404, headers });
  const key = keys[0] ?? 'index';
  if (!Object.hasOwn(records, key)) return new Response(null, { status: 404, headers });
  return new Response(JSON.stringify(records[key as keyof typeof records]), { headers });
}
