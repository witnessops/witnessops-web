-- 006: additive only. Server-written Lesson 1 submission and completion store. AWAITING SECURITY REVIEW.
-- Apply only as academy_migrator through scripts/migrate.sh. Production application requires Karol's separate GO.
-- Readers: academy_app (the check endpoint's writer, own-row status only in code) and the operator read-only listing
-- (db/operator-lesson-submissions.sql). No grant to academy_mcp, academy_mcp_business or any agent role.
CREATE TABLE IF NOT EXISTS public.academy_lesson_submissions (
  owner_id uuid NOT NULL REFERENCES public.academy_identities(id),
  lesson_id text NOT NULL CHECK (lesson_id = 'report-or-evidence'),
  lesson_version text NOT NULL CHECK (lesson_version ~ '^[a-z0-9.-]{1,64}$'),
  submission text NOT NULL CHECK (octet_length(submission) <= 32768),
  draft_version integer NOT NULL CHECK (draft_version >= 1),
  submitted_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  closing_answer text CHECK (closing_answer IS NULL OR char_length(closing_answer) <= 120),
  closing_satisfied boolean NOT NULL DEFAULT false,
  closing_attempts integer NOT NULL DEFAULT 0 CHECK (closing_attempts >= 0),
  closing_satisfied_at timestamptz,
  completed_at timestamptz,
  completed_lesson_version text CHECK (completed_lesson_version IS NULL OR completed_lesson_version ~ '^[a-z0-9.-]{1,64}$'),
  PRIMARY KEY (owner_id, lesson_id),
  CHECK (closing_satisfied = (closing_satisfied_at IS NOT NULL)),
  CHECK ((completed_at IS NULL) = (completed_lesson_version IS NULL))
);
REVOKE ALL ON public.academy_lesson_submissions FROM PUBLIC, academy_mcp, academy_mcp_business;
GRANT SELECT, INSERT, UPDATE ON public.academy_lesson_submissions TO academy_app;
INSERT INTO academy_schema_migrations(version) VALUES ('006_academy_lesson_submissions') ON CONFLICT DO NOTHING;
