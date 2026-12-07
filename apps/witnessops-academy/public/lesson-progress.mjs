import { LABELS } from './lesson-state.mjs';

export const CHECK_IDS = Object.freeze(['re-i-1', 're-i-2', 're-i-3', 're-i-4', 're-ii-1', 're-ii-2', 're-ii-3', 're-iii-1', 're-iii-2', 're-iii-3']);

const record = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const keys = (x, allowed) => Object.keys(x).every((key) => allowed.includes(key));
const text = (x, max) => typeof x === 'string' && x.length <= max;
const singleLine = (x, max) => text(x, max) && !/[\r\n]/.test(x);

/** Decode known lesson formats only. Unknown/MCP text must not be silently replaced. */
export function parseProgress(content) {
  let d;
  try { d = JSON.parse(content); } catch { return null; }
  if (!record(d) || !keys(d, d.schema === 2 ? ['schema', 'attempt', 'claims', 'limit', 'teacherReply', 'history', 'checks', 'demonstrated', 'revision'] : ['schema', 'attempt', 'claims', 'limit', 'teacherReply', 'history'])) return null;
  if (d.schema !== undefined && d.schema !== 1 && d.schema !== 2) return null;
  if (!Array.isArray(d.claims) || d.claims.length !== 3 || !text(d.limit, 1500)) return null;
  if (!d.claims.every(c => record(c) && keys(c, ['label', 'reason'])
    && (c.label == null || LABELS.includes(c.label)) && (c.reason == null || singleLine(c.reason, 500)))) return null;
  const attempt = d.attempt ?? 1;
  const teacherReply = d.teacherReply ?? '';
  const history = d.history ?? [];
  if (!Number.isSafeInteger(attempt) || attempt < 1 || !text(teacherReply, 10000) || !Array.isArray(history)) return null;
  if (!history.every(h => record(h) && keys(h, ['attempt', 'answer', 'reply'])
    && Number.isSafeInteger(h.attempt) && h.attempt > 0 && h.attempt < attempt
    && text(h.answer, 6000) && text(h.reply, 10000))) return null;
  if (d.schema === 2) {
    if (Object.keys(d).length !== 9 || !d.claims.every(c => Object.keys(c).length === 2 && typeof c.reason === 'string')) return null;
    if (!record(d.checks) || !keys(d.checks, CHECK_IDS) || !text(d.demonstrated, 1500) || !text(d.revision, 1500)) return null;
    if (!Object.values(d.checks).every(c => record(c) && Object.keys(c).length === 5 && keys(c, ['answer_text', 'matched', 'attempts', 'hint_used', 'last_checked_at']) && singleLine(c.answer_text, 120) && !c.answer_text.includes('\0') && typeof c.matched === 'boolean' && Number.isSafeInteger(c.attempts) && c.attempts >= 0 && typeof c.hint_used === 'boolean' && (c.last_checked_at === null || (typeof c.last_checked_at === 'string' && !Number.isNaN(Date.parse(c.last_checked_at)) && new Date(c.last_checked_at).toISOString() === c.last_checked_at)))) return null;
  }
  return { schema: d.schema === 2 ? 2 : 1, ...(d.schema === 2 ? { checks: d.checks, demonstrated: d.demonstrated, revision: d.revision } : {}), attempt, claims: d.claims.map(c => ({ label: c.label ?? null, reason: c.reason ?? '' })), limit: d.limit, teacherReply, history };
}
