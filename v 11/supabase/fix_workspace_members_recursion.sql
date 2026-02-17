-- ============================================================================
-- FIX: Infinite recursion in workspace_members RLS policies
-- Error: infinite recursion detected in policy for relation "workspace_members"
-- ============================================================================
-- Run this in Supabase SQL Editor.

-- 1) Safety: ensure RLS is enabled
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;

-- 2) Drop potentially recursive policies
DROP POLICY IF EXISTS "workspace_members_view" ON workspace_members;
DROP POLICY IF EXISTS "workspace_members_select" ON workspace_members;
DROP POLICY IF EXISTS "workspace_members_insert" ON workspace_members;
DROP POLICY IF EXISTS "workspace_members_update" ON workspace_members;
DROP POLICY IF EXISTS "workspace_members_delete" ON workspace_members;
DROP POLICY IF EXISTS "Users can view workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can insert workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Admins can manage workspace members" ON workspace_members;

-- 3) Create SECURITY DEFINER helper functions to avoid policy self-recursion
CREATE OR REPLACE FUNCTION public.is_workspace_admin(p_workspace_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
      AND lower(wm.role) IN ('owner', 'admin')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_workspace_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;

-- 4) Recreate non-recursive policies
CREATE POLICY "workspace_members_select"
ON workspace_members
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid() OR public.is_workspace_admin(workspace_id)
);

CREATE POLICY "workspace_members_insert"
ON workspace_members
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid() OR public.is_workspace_admin(workspace_id)
);

CREATE POLICY "workspace_members_update"
ON workspace_members
FOR UPDATE
TO authenticated
USING (
  public.is_workspace_admin(workspace_id)
)
WITH CHECK (
  public.is_workspace_admin(workspace_id)
);

CREATE POLICY "workspace_members_delete"
ON workspace_members
FOR DELETE
TO authenticated
USING (
  public.is_workspace_admin(workspace_id)
);

-- 5) Optional sanity checks
-- SELECT public.is_workspace_member('<workspace-uuid>'::uuid);
-- SELECT public.is_workspace_admin('<workspace-uuid>'::uuid);
