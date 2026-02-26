-- Migration: fix_avatar_gallery_name_column_and_rls
-- Date: 2026-02-26
-- Fixes:
--   1. Add missing `name` column to avatar_gallery
--   2. Add INSERT / DELETE / UPDATE RLS policies
--   3. Fix storage bucket policies for `avatars` bucket

-- 1. Add name column to avatar_gallery (if not exists)
ALTER TABLE public.avatar_gallery
  ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';

-- 2. Remove default after adding so future inserts must supply a name
ALTER TABLE public.avatar_gallery
  ALTER COLUMN name DROP DEFAULT;

-- 3. RLS: Allow authenticated users to INSERT
DROP POLICY IF EXISTS "avatar_gallery_insert_authenticated" ON public.avatar_gallery;
CREATE POLICY "avatar_gallery_insert_authenticated"
  ON public.avatar_gallery
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- 4. RLS: Allow authenticated users to DELETE
DROP POLICY IF EXISTS "avatar_gallery_delete_authenticated" ON public.avatar_gallery;
CREATE POLICY "avatar_gallery_delete_authenticated"
  ON public.avatar_gallery
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 5. RLS: Allow authenticated users to UPDATE
DROP POLICY IF EXISTS "avatar_gallery_update_authenticated" ON public.avatar_gallery;
CREATE POLICY "avatar_gallery_update_authenticated"
  ON public.avatar_gallery
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- 6. Ensure RLS is enabled
ALTER TABLE public.avatar_gallery ENABLE ROW LEVEL SECURITY;

-- 7. Fix storage upload policy for avatars bucket (authenticated only)
DROP POLICY IF EXISTS "Admins can upload" ON storage.objects;
CREATE POLICY "Authenticated can upload avatars"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'avatars');

-- 8. Allow authenticated to delete from avatars bucket
DROP POLICY IF EXISTS "Authenticated can delete avatars" ON storage.objects;
CREATE POLICY "Authenticated can delete avatars"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'avatars');
