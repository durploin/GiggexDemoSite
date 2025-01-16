-- Create shift_types table
CREATE TABLE IF NOT EXISTS shift_types (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Insert default shift types
INSERT INTO shift_types (name, code, description, display_order) VALUES
  ('Day Shift', 'day', 'Regular daytime shift', 1),
  ('Night Shift', 'night', 'Regular nighttime shift', 2),
  ('Swing Shift', 'swing', 'Afternoon to evening shift', 3),
  ('Rotating Shift', 'rotating', 'Alternating between day and night shifts', 4),
  ('On-Call Shift', 'on_call', 'Available as needed', 5);

-- Add shift_type_id column to jobs table
ALTER TABLE jobs 
  ADD COLUMN shift_type_id INTEGER,
  ADD CONSTRAINT fk_shift_type 
    FOREIGN KEY (shift_type_id) 
    REFERENCES shift_types(id);

-- Migrate existing shift_type values to shift_type_id
UPDATE jobs
SET shift_type_id = (
  SELECT id FROM shift_types 
  WHERE code = jobs.shift_type
)
WHERE shift_type IS NOT NULL;

-- Make shift_type_id required after migration
ALTER TABLE jobs
  ALTER COLUMN shift_type_id SET NOT NULL;

-- Add preferred_shift_type_id to users table
ALTER TABLE users
  ADD COLUMN preferred_shift_type_id INTEGER,
  ADD CONSTRAINT fk_preferred_shift_type
    FOREIGN KEY (preferred_shift_type_id)
    REFERENCES shift_types(id);

-- Migrate existing preferred_shift_type values
UPDATE users
SET preferred_shift_type_id = (
  SELECT id FROM shift_types 
  WHERE code = users.preferred_shift_type
)
WHERE preferred_shift_type IS NOT NULL;
