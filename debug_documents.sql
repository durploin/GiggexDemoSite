-- Check all documents for user 3 and their processing status
SELECT 
    id,
    file_name,
    document_type,
    verification_status,
    created_at,
    metadata->>'processingStatus' as processing_status,
    metadata->>'extractedData' IS NOT NULL as has_extracted_data,
    LENGTH(metadata->>'extractedData') as extracted_data_length
FROM credential_documents 
WHERE uploaded_by = 3 
ORDER BY created_at DESC;