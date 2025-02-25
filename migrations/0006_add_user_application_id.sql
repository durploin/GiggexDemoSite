-- Drop the UUID column since we're simplifying the schema
ALTER TABLE job_applications 
DROP COLUMN IF EXISTS user_application_id;

-- Drop the index if it exists
DROP INDEX IF EXISTS idx_job_applications_user_application_id;