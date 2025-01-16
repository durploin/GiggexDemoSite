-- Add shift_type_id column to jobs table
ALTER TABLE jobs 
  ADD COLUMN IF NOT EXISTS shift_type_id INTEGER REFERENCES shift_types(id);

-- Migrate existing shift_type values to shift_type_id
UPDATE jobs
SET shift_type_id = (
  SELECT id FROM shift_types 
  WHERE code = shift_type
)
WHERE shift_type IS NOT NULL AND shift_type_id IS NULL;
