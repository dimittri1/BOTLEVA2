-- Insert seed users into auth.users
-- Note: These INSERT statements will create users directly in the auth schema
-- The passwords will be hashed automatically by Supabase

-- Insert admin user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_user_meta_data,
  aud,
  role
)
VALUES (
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'andepitra@gmail.com',
  crypt('1234d', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"name": "André Pitra", "role": "admin"}',
  'authenticated',
  'authenticated'
) ON CONFLICT (email) DO NOTHING;

-- Insert regular user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_user_meta_data,
  aud,
  role
)
VALUES (
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'dldimi64@gmail.com',
  crypt('1234d', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"name": "Usuário Teste", "role": "normal_user"}',
  'authenticated',
  'authenticated'
) ON CONFLICT (email) DO NOTHING;

-- Create profiles for these users (this will be handled by the trigger)
-- The trigger will automatically create profiles when users are inserted