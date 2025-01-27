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

// Document validation schema
export const documentUploadSchema = (documentType: DocumentType) => z.object({
  file: z.any()
    .refine((file) => file instanceof File, "File is required")
    .refine(
      (file) => file.size <= documentType.maxFileSizeMb * 1024 * 1024,
      `File size must be less than ${documentType.maxFileSizeMb}MB`
    )
    .refine(
      (file) => documentType.allowedMimeTypes.includes(file.type),
      `File type must be one of: ${documentType.allowedMimeTypes.map(mime => mime.split('/')[1].toUpperCase()).join(', ')}`
    ),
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

// Helper function to get friendly file type description
export function getFileTypeDescription(mimeTypes: string[]): string {
  return mimeTypes
    .map(mime => mime.split('/')[1].toUpperCase())
    .join(', ');
}

// Helper function to generate metadata schema based on required fields
export function generateMetadataSchema(requiredFields: Record<string, MetadataField>) {
  const schema: Record<string, any> = {};

  for (const [key, field] of Object.entries(requiredFields)) {
    let fieldSchema = z.string();

    switch (field.type) {
      case "number":
        fieldSchema = z.string().transform(Number);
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