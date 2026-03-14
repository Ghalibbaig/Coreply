-- Deprecation notice for workspace_integrations
-- Date: 2026-03-15
-- Action required: read-only preservation; no new application code writes here.
--
-- Background:
--   Channel credentials are now stored exclusively in workspace_channel_configs
--   (encrypted via ChannelKeyManager). The backend routes and message routing
--   service no longer query workspace_integrations at runtime.
--
-- This migration:
--   1. Renames workspace_integrations to workspace_integrations_legacy (preserving data).
--   2. Creates a view workspace_integrations pointing to the legacy table so any
--      ad-hoc SQL tooling / external integrations using the old name still resolve.
--   3. Revokes INSERT / UPDATE / DELETE from non-service-role users on the view
--      to enforce read-only access going forward.
--
-- Safe to run idempotently. If the rename already happened, all steps are skipped
-- via explicit checks.

BEGIN;

DO $$
BEGIN
  -- Step 1: Rename underlying table if not yet renamed
  IF to_regclass('public.workspace_integrations') IS NOT NULL
     AND to_regclass('public.workspace_integrations_legacy') IS NULL THEN
    ALTER TABLE public.workspace_integrations
      RENAME TO workspace_integrations_legacy;
    RAISE NOTICE 'Renamed workspace_integrations -> workspace_integrations_legacy';
  END IF;
END $$;

-- Step 2: Create compat view if base table now exists under legacy name
DO $$
BEGIN
  IF to_regclass('public.workspace_integrations_legacy') IS NOT NULL
     AND to_regclass('public.workspace_integrations') IS NULL THEN
    EXECUTE $v$
      CREATE VIEW public.workspace_integrations AS
        SELECT * FROM public.workspace_integrations_legacy;
    $v$;
    RAISE NOTICE 'Created read-only compat view workspace_integrations';
  END IF;
END $$;

-- Step 3: Ensure authenticated users can still SELECT through the view (for
--         any remaining reports), but block mutations via the view.
DO $$
BEGIN
  IF to_regclass('public.workspace_integrations') IS NOT NULL THEN
    -- Grant SELECT only
    EXECUTE 'GRANT SELECT ON public.workspace_integrations TO authenticated';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON public.workspace_integrations FROM authenticated';
    RAISE NOTICE 'workspace_integrations view is now read-only for authenticated users';
  END IF;
END $$;

COMMIT;
