
-- RUN THIS IN SUPABASE SQL EDITOR TO FIX YOUR ADMIN ACCESS

-- Replace the email below with your login email
UPDATE profiles
SET role = 'admin', plan_id = 'agency'
WHERE email = 'ghalib.baig86@gmail.com'; 

-- Verification: Check if it worked
SELECT * FROM profiles WHERE email = 'ghalib.baig86@gmail.com';
