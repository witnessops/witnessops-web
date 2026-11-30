// SERVER-ONLY. PLACEHOLDER answer key for Product/Karol to replace. Never import from browser code, MCP or curriculum.
const answers = {
  're-i-1': 'Only claimed', 're-i-2': 'Contradicted', 're-i-3': '3', 're-i-4': 'the limit',
  're-ii-1': '1', 're-ii-2': ['14:05 · UTC-6', '14:05 · America/Chicago'],
  're-ii-3': 'a gap', 're-iii-1': 'A · 02:07:51 UTC', 're-iii-2': '2', 're-iii-3': 'the agent',
};
export const normalise = text => text.trim().replace(/\s*[·|]\s*/g, ' · ').replace(/\s+/g, ' ').toLowerCase();
export function matchCheck(id, answer) {
  const expected = Object.hasOwn(answers, id) ? answers[id] : undefined;
  return typeof answer === 'string' && expected !== undefined && [expected].flat().some(value => normalise(value) === normalise(answer));
}
export function checkClosing(answer, submission) {
  const match = typeof answer === 'string' && /^([abc])\s*[·|]\s*(\S.*)$/i.exec(answer.trim());
  return Boolean(match && match[1].toLowerCase() === 'a' && !/report/i.test(match[2]) && typeof submission?.limit === 'string' && submission.limit.trim());
}
