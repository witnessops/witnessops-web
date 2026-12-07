import { readFileSync } from 'node:fs';
import { CHECK_IDS, LESSON_CHECK_VERSION } from './lesson-checks.mjs';
export const normalise = text => text.normalize('NFC').replace(/−/g, '-').replace(/[’‘]/g, "'").trim().replace(/\s*[·|]\s*/g, ' · ').replace(/\s+/g, ' ').toLowerCase();
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const forms = (value, max) => Array.isArray(value) && value.length >= 1 && value.length <= max && value.every(s => typeof s === 'string' && s.length >= 1 && s.length <= 120 && !/[\r\n\0\u2028\u2029]/.test(s) && s.trim());
export function parseLessonKey(json) {
  try {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (!object(data) || Object.keys(data).some(k => !['schema', 'kind', 'lesson_version', 'checks', 'closing', 'not_yet', 'source'].includes(k)) || data.schema !== 1 || !['real', 'synthetic'].includes(data.kind) || data.lesson_version !== LESSON_CHECK_VERSION || (data.source !== undefined && typeof data.source !== 'string') || !object(data.checks) || Object.keys(data.checks).length !== CHECK_IDS.length || CHECK_IDS.some(id => !forms(data.checks[id], 20)) || !forms(data.closing, 40)) return null;
    if (data.not_yet !== undefined && (!object(data.not_yet) || Object.entries(data.not_yet).some(([id, values]) => ![...CHECK_IDS, 'closing'].includes(id) || !forms(values, id === 'closing' ? 40 : 20)))) return null;
    return Object.freeze({ kind: data.kind, checks: new Map(CHECK_IDS.map(id => [id, new Set(data.checks[id].map(normalise))])), closing: new Set(data.closing.map(normalise)) });
  } catch { return null; }
}
export function loadLessonKey(path) { try { return path ? parseLessonKey(readFileSync(path, 'utf8')) : null; } catch { return null; } }
export const matchCheck = (key, id, answer) => Boolean(key && CHECK_IDS.includes(id) && typeof answer === 'string' && key.checks.get(id)?.has(normalise(answer)));
export const matchClosing = (key, answer) => Boolean(key && typeof answer === 'string' && key.closing.has(normalise(answer)));
export const limitPresent = submission => typeof submission?.limit === 'string' && submission.limit.trim() !== '';
