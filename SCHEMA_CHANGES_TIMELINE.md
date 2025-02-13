# Database Schema Changes Timeline (December 31, 2024 - February 13, 2025)

## January 1st, 2025 (backup_01012025_hospital_jobs.sql)
### Tables Present:
- hospitals
- jobs
- users
- cities
- city_hospitals
- city_jobs

## January 17th, 2025 (backup_schema_20250117_033538.sql)
### New Tables Added:
1. credential_categories
   - Manages different types of credentials required
   - Added required flag and display order

2. credentials
   - Tracks individual credentials for users
   - Added verification workflow (status, notes, verified_by)

3. credential_documents
   - Document management for credentials
   - Added Azure blob storage integration fields

4. application_workflow_states
   - New workflow management system
   - Tracks application states and transitions

5. specialties
   - Profession-specific specialties
   - Links to professions table

6. user_specialties
   - Many-to-many relationship for user specialties
   - Tracks user specialty assignments

### Major Changes:
1. PostGIS Extension Added
   - Added spatial capabilities
   - Enhanced location-based queries

2. New Enums Created:
   - application_status
   - credential_status
   - document_type
   - verification_status
   - shift_type

3. Enhanced Job Applications
   - Split into user_applications and job_applications
   - Added workflow state tracking
   - Enhanced status tracking

4. Hospital Management
   - Added hospital_departments table
   - Enhanced city-hospital relationships
   - Added specialty tracking

## February 13, 2025
### Tables Removed:
1. migration_audit_log
   - Removed deprecated audit logging table
   - Consolidated logging into application-level tracking

2. job_applications_backup_20250111
   - Removed temporary backup table
   - Original data preserved in job_applications table

This indicates significant development work was done during this period, particularly around:
- Credential management system
- Enhanced location-based features
- Workflow management
- Document handling with Azure integration

All these changes are present in the current schema but missing from the Git history.