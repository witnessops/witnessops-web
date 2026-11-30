const labels = Object.freeze(['Evidenced', 'Only claimed', 'Contradicted']);
const q = (id, section, kind, prompt, format, placeholder, mascot, hint, options) => Object.freeze({ id, section, kind, prompt, format, placeholder, mascot, hint, ...(options ? { options: Object.freeze(options) } : {}) });
export const LESSON_CHECKS = Object.freeze({ 'report-or-evidence': Object.freeze([
  q('re-i-1', 'I', 'choice', "PLACEHOLDER I-1 · Only the agent's report says it happened, and you find no record either way. Which label fits?", 'Format: one of the three labels.', '', 'code', 'Re-read what Docs says a missing record is.', labels),
  q('re-i-2', 'I', 'choice', 'PLACEHOLDER I-2 · An explicit record of the same target and time shows something incompatible with the claim. Which label fits?', 'Format: one of the three labels.', '', 'docs', 'Look at the third label card in Section I.', labels),
  q('re-i-3', 'I', 'text', 'PLACEHOLDER I-3 · How many things should a good record have, according to Docs?', 'Format: a number, e.g. 5', '0', 'docs', 'Count the emphasised items in the paragraph before the labels.'),
  q('re-i-4', 'I', 'choice', 'PLACEHOLDER I-4 · Which line does Docs say people forget?', 'Format: choose one.', '', 'security', "Read Docs's last quote in Section I.", ['the label', 'the limit', 'the source']),
  q('re-ii-1', 'II', 'text', "PLACEHOLDER II-1 · How many of the worked example's claims did Docs label Evidenced?", 'Format: a number, e.g. 5', '0', 'docs', "Count the green labels in Docs's sorted list."),
  q('re-ii-2', 'II', 'text', 'PLACEHOLDER II-2 · When was the commit observed? Give the time and its zone.', 'Format: time · zone, e.g. 00:00 · UTC+0', '00:00 · UTC+0', 'docs', 'The first block of the evidence record has an Observed line.'),
  q('re-ii-3', 'II', 'choice', 'PLACEHOLDER II-3 · The deploy log shows no entry in the inspected window. What is that?', 'Format: choose one.', '', 'security', "Read Docs's closing quote under the worked example.", ['a gap', 'a no']),
  q('re-iii-1', 'III', 'text', 'PLACEHOLDER III-1 · Which artifact shows when the job finished, and at what time?', 'Format: artifact letter · time with zone, e.g. X · 00:00:00 UTC', 'X · 00:00:00 UTC', 'docs', 'Open the artifact whose lines carry start and done times.'),
  q('re-iii-2', 'III', 'text', 'PLACEHOLDER III-2 · How many databases does artifact B list?', 'Format: a number, e.g. 5', '0', 'docs', "Read B's databases line and count the dumps."),
  q('re-iii-3', 'III', 'choice', 'PLACEHOLDER III-3 · Who states “Restore tested.”?', 'Format: choose one.', '', 'code', 'Compare the report with what C actually contains.', ['the agent', 'artifact C']),
]) });
export const CHECK_IDS = Object.freeze(LESSON_CHECKS['report-or-evidence'].map(question => question.id));
export const CLOSING_CHECK = Object.freeze({ id: 're-closing', prompt: 'PLACEHOLDER closing · For the claim you labelled Evidenced, name the artifact and the field that shows it.', format: 'Format: A|B|C · <field or value>, e.g. X · done time', placeholder: 'X · field or value', mascot: 'docs', hint: "Use an artifact you can open yourself, not the agent's report. Check which artifact actually contains a record." });
export const LESSON_CHECK_VERSION = 'report-or-evidence.pilot-2026-11-30.v1';
