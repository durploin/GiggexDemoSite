-- Add user_application_id column to job_applications table
ALTER TABLE job_applications 
ADD COLUMN IF NOT EXISTS user_application_id UUID DEFAULT gen_random_uuid();

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_job_applications_user_application_id 
ON job_applications(user_application_id);
