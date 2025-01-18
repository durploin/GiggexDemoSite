-- Remove deprecated fields from users table
ALTER TABLE users 
DROP COLUMN IF EXISTS preferred_shift_type,
DROP COLUMN IF EXISTS remember_token,
DROP COLUMN IF EXISTS preferred_city_id,
DROP COLUMN IF EXISTS preferred_shift_type_id;
