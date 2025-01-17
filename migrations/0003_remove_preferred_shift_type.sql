-- Remove preferred_shift_type_id from users table since it's no longer needed
ALTER TABLE users 
DROP COLUMN IF EXISTS preferred_shift_type_id;
