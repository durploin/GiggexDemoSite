-- Restore preferred_shift_type_id to users table since it's needed for login
ALTER TABLE users 
ADD COLUMN preferred_shift_type_id INTEGER REFERENCES shift_types(id);

-- Restore any previous values if possible (safe no-op if no data exists)
UPDATE users u
SET preferred_shift_type_id = (
  SELECT shift_type_id 
  FROM user_shifttypes ust 
  WHERE ust.user_id = u.id AND ust.is_primary = true
  LIMIT 1
);
