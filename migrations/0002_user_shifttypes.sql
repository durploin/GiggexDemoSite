-- Create user_shifttypes table
CREATE TABLE IF NOT EXISTS user_shifttypes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  shift_type_id INTEGER NOT NULL REFERENCES shift_types(id),
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, shift_type_id)
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_shifttypes_user_id ON user_shifttypes(user_id);
CREATE INDEX IF NOT EXISTS idx_user_shifttypes_shift_type_id ON user_shifttypes(shift_type_id);
