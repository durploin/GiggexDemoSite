import { DocumentFields } from "@azure/ai-form-recognizer";

export interface DriverLicenseData {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  documentNumber: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  issueDate: string;
  height: string;
  weight: string;
}

export async function processDriverLicense(fields: DocumentFields): Promise<DriverLicenseData | null> {
  if (!fields) return null;

  const {
    FirstName,
    LastName,
    DocumentNumber,
    DateOfBirth,
    Address,
    AddressCity,
    AddressState,
    AddressPostalCode,
    DateOfIssue,
    Height,
    Weight
  } = fields;

  return {
    firstName: FirstName?.content || 'N/A',
    lastName: LastName?.content || 'N/A',
    dateOfBirth: DateOfBirth?.content || 'N/A',
    documentNumber: DocumentNumber?.content || 'N/A',
    address: Address?.content || 'N/A',
    city: AddressCity?.content || 'N/A',
    state: AddressState?.content || 'N/A',
    zipCode: AddressPostalCode?.content || 'N/A',
    issueDate: DateOfIssue?.content || 'N/A',
    height: Height?.content || 'N/A',
    weight: Weight?.content || 'N/A'
  };
}
