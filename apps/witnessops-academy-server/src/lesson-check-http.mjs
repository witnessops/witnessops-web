import { matchCheck, matchClosing, limitPresent } from './lesson-check-key.mjs';
import { CHECK_IDS, LESSON_CHECK_VERSION } from './lesson-checks.mjs';
import { parseProgress } from '../../witnessops-academy/public/lesson-progress.mjs';

export const lessonCheckRoute = pathname => /^\/academy\/api\/lessons\/report-or-evidence\/(checks|submission|closing-check)$/.exec(pathname)?.[1] ?? null;
const status = row => row ? { submitted: true, submitted_at: row.submitted_at, closing_satisfied: row.closing_satisfied, completed_at: row.completed_at, lesson_version: row.lesson_version } : { submitted: false };
export async function lessonSubmissionStatus(db, owner) {
  const result = await db.query("SELECT submitted_at, closing_satisfied, completed_at, lesson_version FROM academy_lesson_submissions WHERE owner_id=$1 AND lesson_id='report-or-evidence'", [owner]);
  return status(result.rows[0]);
}
export function createLessonCheckHandler({ db, getSession, hasAccess, csrfCheck, send, readBody, discardAfterResponse, log, limiter, lessonKey }) {
  return async (req, res, route) => {
    const session = await getSession(req);
    if (!session) return send(res, 401, { error: 'unauthenticated' });
    if (!await hasAccess(session.identity_id)) return send(res, 403, { error: 'access_required' });
    const allowed = route === 'submission' ? ['GET', 'POST'] : ['POST'];
    if (!allowed.includes(req.method)) return send(res, 405, { error: 'method_not_allowed' }, { Allow: allowed.join(', ') });
    try {
      if (req.method === 'GET') return send(res, 200, await lessonSubmissionStatus(db, session.identity_id));
      if (csrfCheck(req, session)) return send(res, 403, { error: 'csrf' });
      if ((req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') return send(res, 415, { error: 'json_required' });
      let body;
      try { body = JSON.parse(await readBody(req, 4096)); } catch (error) {
        if (error.status === 413) { send(res, 413, { error: 'body_too_large' }); discardAfterResponse(res, req); return; }
        return send(res, 400, { error: 'bad_json' });
      }
      const fields = route === 'checks' ? ['question_id', 'answer'] : route === 'submission' ? ['draft_version'] : ['answer'];
      if (!body || typeof body !== 'object' || Array.isArray(body)) return send(res, 400, { error: 'invalid_fields' });
      if (Object.keys(body).some(k => !fields.includes(k))) return send(res, 400, { error: 'unexpected_fields' });
      if (route !== 'submission' && (typeof body.answer !== 'string' || body.answer.length > 120 || /[\r\n\0]/.test(body.answer))) return send(res, 400, { error: 'invalid_fields' });
      if (route === 'checks' && !CHECK_IDS.includes(body.question_id)) return send(res, 400, { error: 'unknown_question' });
      if (route === 'submission' && (!Number.isSafeInteger(body.draft_version) || body.draft_version < 1)) return send(res, 400, { error: 'invalid_fields' });
      if (route !== 'submission' && !lessonKey) return send(res, 503, { error: 'checks_unavailable' });
      if (route !== 'submission') {
        const decision = limiter(session.token_hash, route === 'checks' ? body.question_id : 're-closing');
        if (!decision.allowed) return send(res, 429, { error: 'rate_limited' }, { 'Retry-After': String(decision.retryAfter) });
      }
      const owner = session.identity_id;
      if (route === 'checks') {
        const matched = matchCheck(lessonKey, body.question_id, body.answer);
        log({ ev: 'lesson_check', identity: owner, question: body.question_id, matched });
        return send(res, 200, { question_id: body.question_id, matched });
      }
      if (route === 'submission') {
        const draft = (await db.query("SELECT content, version FROM academy_lesson_drafts WHERE owner_id=$1 AND lesson_id='report-or-evidence'", [owner])).rows[0];
        if (!draft || draft.version !== body.draft_version) return send(res, 409, { error: 'draft_changed' });
        const d = parseProgress(draft.content);
        const missing = [];
        for (let i = 0; i < 3; i++) { if (!d?.claims[i]?.label?.trim()) missing.push(`claim-${i+1}`); if (!d?.claims[i]?.reason?.trim()) missing.push(`reason-${i+1}`); }
        for (const k of ['limit', 'demonstrated', 'revision']) if (!d?.[k]?.trim()) missing.push(k);
        if (d?.schema !== 2 || missing.length) return send(res, 400, { error: 'submission_incomplete', fields: missing });
        const frozen = JSON.stringify({ claims: d.claims, limit: d.limit, demonstrated: d.demonstrated, revision: d.revision });
        const result = await db.query(`INSERT INTO academy_lesson_submissions (owner_id, lesson_id, lesson_version, submission, draft_version) VALUES ($1,'report-or-evidence',$2,$3,$4)
          ON CONFLICT (owner_id, lesson_id) DO UPDATE SET lesson_version=EXCLUDED.lesson_version, submission=EXCLUDED.submission, draft_version=EXCLUDED.draft_version, submitted_at=now(), closing_answer=NULL, closing_satisfied=false, closing_attempts=0, closing_satisfied_at=NULL WHERE academy_lesson_submissions.draft_version <= EXCLUDED.draft_version AND academy_lesson_submissions.completed_at IS NULL RETURNING submitted_at, closing_satisfied, completed_at, lesson_version`, [owner, LESSON_CHECK_VERSION, frozen, body.draft_version]);
        if (!result.rows.length) {
          const existing = (await db.query("SELECT completed_at FROM academy_lesson_submissions WHERE owner_id=$1 AND lesson_id='report-or-evidence'", [owner])).rows[0];
          return send(res, 409, { error: existing?.completed_at ? 'already_completed' : 'submission_newer' });
        }
        log({ ev: 'lesson_submitted', identity: owner });
        return send(res, 200, status(result.rows[0]));
      }
      const row = (await db.query("SELECT submission, draft_version, completed_at FROM academy_lesson_submissions WHERE owner_id=$1 AND lesson_id='report-or-evidence'", [owner])).rows[0];
      if (!row) return send(res, 409, { error: 'submission_required' });
      if (row.completed_at) return send(res, 409, { error: 'already_completed' });
      const satisfied = matchClosing(lessonKey, body.answer) && limitPresent(JSON.parse(row.submission));
      const result = await db.query(`UPDATE academy_lesson_submissions SET closing_answer=$2, closing_attempts=closing_attempts+1, closing_satisfied=closing_satisfied OR $3, closing_satisfied_at=COALESCE(closing_satisfied_at, CASE WHEN $3 THEN now() END), completed_at=COALESCE(completed_at, CASE WHEN $3 THEN now() END), completed_lesson_version=COALESCE(completed_lesson_version, CASE WHEN $3 THEN $4 END) WHERE owner_id=$1 AND lesson_id='report-or-evidence' AND draft_version=$5 AND completed_at IS NULL RETURNING submitted_at, closing_satisfied, completed_at, lesson_version`, [owner, body.answer, satisfied, LESSON_CHECK_VERSION, row.draft_version]);
      if (!result.rows.length) { log({ ev: 'lesson_closing_conflict', identity: owner }); return send(res, 409, { error: 'submission_changed' }); }
      log({ ev: 'lesson_closing_check', identity: owner, satisfied });
      return send(res, 200, { satisfied, ...status(result.rows[0]) });
    } catch { log({ ev: 'lesson_check_unavailable', route }); return send(res, 503, { error: 'lesson_unavailable' }); }
  };
}
