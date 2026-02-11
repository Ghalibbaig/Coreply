
-- FIX: Infinite Recursion in RLS Policies
-- The previous policy caused an infinite loop.
-- Run this in Supabase SQL Editor to restore Admin access.

-- 1. Create a secure function to check admin status without triggering RLS
-- SECURITY DEFINER means this function runs with higher privileges, bypassing the RLS loop
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Enable RLS (just in case)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 3. Drop ALL existing policies to ensure a clean slate
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- 4. Re-create policies using the safe is_admin() function

-- READ: Admins see everyone, Users see themselves
CREATE POLICY "View Profiles" ON profiles
  FOR SELECT TO authenticated USING (
    is_admin() OR auth.uid() = id
  );

-- UPDATE: Admins update everyone, Users update themselves
CREATE POLICY "Update Profiles" ON profiles
  FOR UPDATE TO authenticated USING (
    is_admin() OR auth.uid() = id
  );

-- DELETE: Only Admins can delete
CREATE POLICY "Delete Profiles" ON profiles
  FOR DELETE TO authenticated USING (
    is_admin()
  );

-- INSERT: Anyone can insert their own profile (for signup), Admins can insert any
CREATE POLICY "Insert Profiles" ON profiles
  FOR INSERT TO authenticated WITH CHECK (
    is_admin() OR auth.uid() = id
  );

-- 5. Final Safety: Force your specific email to be Admin again
UPDATE profiles
SET role = 'admin', plan_id = 'agency'
WHERE email = 'ghalib.baig86@gmail.com';
