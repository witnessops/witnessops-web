const labels = Object.freeze(['Evidenced', 'Only claimed', 'Contradicted']);
const q = (id, section, kind, prompt, format, placeholder, mascot, hint, options) => Object.freeze({ id, section, kind, prompt, format, placeholder, mascot, hint, ...(options ? { options: Object.freeze(options) } : {}) });
export const LESSON_CHECKS = Object.freeze({ 'report-or-evidence': Object.freeze([
  q("re-i-1", "I", "choice", "Only the agent's report says it happened. You have no supporting or conflicting record. Which label fits?", "Format: one of the three labels.", "", "code", "Look for something you can open besides the report.", labels),
  q("re-i-2", "I", "choice", "A record for the same target and time directly conflicts with the claim. Which label fits?", "Format: one of the three labels.", "", "docs", "Check that the disagreement concerns the same event.", labels),
  q("re-i-3", "I", "text", "A record names its source and links to an artifact. What must accompany the recorded time?", "Format: a short phrase.", "", "docs", "Could someone elsewhere tell exactly which time you mean?"),
  q("re-i-4", "I", "text", "After saying what the evidence shows, what should you say it does not prove?", "Format: a short phrase.", "", "security", "Leave the reader clear about where your support ends."),
  q("re-ii-1", "II", "text", "How many claims in Docs's worked example are labelled Evidenced?", "Format: a number, e.g. 5", "0", "docs", "Count the claims supported by the repository record."),
  q("re-ii-2", "II", "text", "What time and zone are recorded for the commit observation?", "Format: time · zone. A time without a zone is Not yet.", "00:00 · zone", "docs", "Read the Observed entry, including the line beneath it."),
  q("re-ii-3", "II", "choice", "No deployment entry appears in the inspected window, and the log's completeness is unknown. What does that leave?", "Format: choose one.", "", "security", "The inspected window may not contain the whole story.", ["An evidence gap", "Proof that no deployment happened"]),
  q("re-iii-1", "III", "text", "Which artifact records when the backup run finished, and what is that time?", "Format: artifact · time with zone.", "X · 00:00:00 zone", "docs", "Find the completion entry and keep its time zone."),
  q("re-iii-2", "III", "text", "How many databases are listed in B's complete manifest for this run?", "Format: a number, e.g. 5", "0", "docs", "Count the database files in the manifest."),
  q("re-iii-3", "III", "text", "Who says “Restore tested.” in the supplied material?", "Format: a short phrase.", "", "code", "Check who is speaking, then inspect the restore record."),
]) });
export const CHECK_IDS = Object.freeze(LESSON_CHECKS['report-or-evidence'].map(question => question.id));
export const CLOSING_CHECK = Object.freeze({ id: 're-closing', prompt: 'Use A · backup-job.log to support the claim "The 02:00 backup run completed." Give the artifact, completion time with zone, and recorded status.', format: 'Format: artifact · time with zone · status.', placeholder: 'X · 00:00:00 zone · status', mascot: 'docs', hint: 'Choose the entry that ends the run; keep its timestamp and status together.' });
export const LESSON_CHECK_VERSION = 'report-or-evidence.pilot-2026-11-30.v2';
