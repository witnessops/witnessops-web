-- Map UUIDs to people only through the owner's invitation records (approval_reference); no email or name is stored.
-- Follow-up (not in this PR): a dedicated SELECT-only operator role is suggested; this script currently relies on academy_migrator inside a READ ONLY transaction.
\set ON_ERROR_STOP on
BEGIN TRANSACTION READ ONLY;
SET LOCAL ROLE academy_migrator;
SELECT owner_id AS identity_uuid, lesson_id, lesson_version, submitted_at, closing_satisfied, closing_attempts, closing_answer, closing_satisfied_at, completed_at, completed_lesson_version, draft_version, submission
FROM public.academy_lesson_submissions ORDER BY submitted_at;
ROLLBACK;
