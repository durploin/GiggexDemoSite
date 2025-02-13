-- First remove foreign key constraints
ALTER TABLE hospital_jobs DROP CONSTRAINT IF EXISTS hospital_jobs_job_id_fkey;
ALTER TABLE job_applications DROP CONSTRAINT IF EXISTS job_applications_job_id_fkey;

-- Drop the jobs table and related junction tables
DROP TABLE IF EXISTS hospital_jobs;
DROP TABLE IF EXISTS jobs;

-- Remove the shift_type enum type if it's no longer needed
DROP TYPE IF EXISTS shift_type;
