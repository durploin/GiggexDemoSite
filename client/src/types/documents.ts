import { z } from "zod";

export interface DocumentType {
  id: number;
  name: string;
  code: string;
  categoryId: number;
  allowedMimeTypes: string[];
  maxFileSizeMb: number;
  requiresExpiration: boolean;
  requiresRenewal: boolean;
  requiredMetadataFields: Record<string, MetadataField>;
  displayOrder: number;
}

export interface MetadataField {
  type: "string" | "number" | "date";
  required: boolean;
}

export interface DocumentCategory {
  id: number;
  name: string;
  code: string;
  displayOrder: number;
}

// Document validation schema
export const documentUploadSchema = (documentType: string) => z.object({
  file: z.any()
    .refine((file) => file instanceof File, "File is required")
    .refine(
      (file) => file.size <= 10 * 1024 * 1024,
      "File size must be less than 10MB"
    )
    .refine((file) => getAllowedMimeTypes(documentType).includes(file.type), `File type must be one of: ${getFileTypeDescription(documentType)}`),
  documentTypeId: z.number(),
  metadata: z.record(z.unknown())
});

export type DocumentUploadInput = z.infer<ReturnType<typeof documentUploadSchema>>;

// Helper function to validate file type against allowed types
export function isValidFileType(file: File, allowedTypes: string[]): boolean {
  return allowedTypes.includes(file.type);
}

// Helper function to validate file size
export function isValidFileSize(file: File, maxSizeMb: number): boolean {
  return file.size <= maxSizeMb * 1024 * 1024;
}

// Helper function to get allowed MIME types based on document type
export function getAllowedMimeTypes(documentType: string): string[] {
  switch (documentType) {
    case 'drivers_license':
      return [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/jpeg',
        'image/png'
      ];
    case 'cv':
      return [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ];
    default:
      return ['application/pdf'];
  }
}

// Helper function to get friendly file type description
export function getFileTypeDescription(documentType: string): string {
  switch (documentType) {
    case 'drivers_license':
      return 'PDF, DOCX, JPEG, or PNG';
    case 'cv':
      return 'PDF or DOCX';
    default:
      return 'PDF';
  }
}

// Helper function to generate metadata schema based on required fields
export function generateMetadataSchema(requiredFields: Record<string, MetadataField>) {
  const schema: Record<string, any> = {};

  for (const [key, field] of Object.entries(requiredFields)) {
    let fieldSchema = z.string();

    switch (field.type) {
      case "number":
        fieldSchema = z.number();
        break;
      case "date":
        fieldSchema = z.string().datetime();
        break;
      default:
        fieldSchema = z.string();
    }

    if (field.required) {
      fieldSchema = fieldSchema.min(1, `${key} is required`);
    } else {
      fieldSchema = fieldSchema.optional();
    }

    schema[key] = fieldSchema;
  }

  return z.object(schema);
}

export type DocumentMetadata = z.infer<ReturnType<typeof generateMetadataSchema>>;