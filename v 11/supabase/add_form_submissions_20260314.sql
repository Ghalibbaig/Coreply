-- Add form_submissions table and counters
-- Idempotent and safe to re-run

CREATE TABLE IF NOT EXISTS public.form_submissions (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid        NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  form_id       uuid        NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  source        text        DEFAULT 'widget',
  submitter     text,
  payload       jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_form_submissions_workspace ON public.form_submissions(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_form_submissions_form      ON public.form_submissions(form_id, created_at DESC);

ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "form_submissions_workspace_select" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_workspace_insert" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_workspace_delete" ON public.form_submissions;
DROP POLICY IF EXISTS "form_submissions_anon_insert" ON public.form_submissions;

CREATE POLICY "form_submissions_workspace_select"
  ON public.form_submissions FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_workspace_insert"
  ON public.form_submissions FOR INSERT TO authenticated
  WITH CHECK (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_workspace_delete"
  ON public.form_submissions FOR DELETE TO authenticated
  USING (workspace_id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = auth.uid()));

CREATE POLICY "form_submissions_anon_insert"
  ON public.form_submissions FOR INSERT TO anon
  WITH CHECK (
    workspace_id IS NOT NULL
    AND form_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.forms f
      WHERE f.id = form_submissions.form_id
        AND f.workspace_id = form_submissions.workspace_id
        AND COALESCE(f.is_active, false) = true
    )
  );

CREATE OR REPLACE FUNCTION public.on_form_submission_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.forms
  SET submissions = COALESCE(submissions, 0) + 1,
      updated_at = now()
  WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS form_submissions_counter_insert ON public.form_submissions;
CREATE TRIGGER form_submissions_counter_insert
  AFTER INSERT ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.on_form_submission_insert();

CREATE OR REPLACE FUNCTION public.on_form_submission_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.forms
  SET submissions = GREATEST(COALESCE(submissions, 1) - 1, 0),
      updated_at = now()
  WHERE id = OLD.form_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS form_submissions_counter_delete ON public.form_submissions;
CREATE TRIGGER form_submissions_counter_delete
  AFTER DELETE ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.on_form_submission_delete();
