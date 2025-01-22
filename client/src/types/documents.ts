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
export const documentUploadSchema = z.object({
  file: z.any()
    .refine((file) => file instanceof File, "File is required")
    .refine(
      (file) => file.size <= 10 * 1024 * 1024,
      "File size must be less than 10MB"
    ),
  documentTypeId: z.number(),
  metadata: z.record(z.unknown())
});

export type DocumentUploadInput = z.infer<typeof documentUploadSchema>;

// Helper function to validate file type
export function isValidFileType(file: File, allowedTypes: string[]): boolean {
  return allowedTypes.includes(file.type);
}

// Helper function to validate file size
export function isValidFileSize(file: File, maxSizeMb: number): boolean {
  return file.size <= maxSizeMb * 1024 * 1024;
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
