import { FC, useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload, Trash2, FileText, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from 'date-fns';
import { useLocation } from 'wouter';
import React from 'react';
import DocumentViewerModal from "@/components/DocumentViewerModal";
import { cn } from '@/lib/utils';


interface Category {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
}

interface Document {
  id: number;
  file_name: string;
  file_url: string;
  created_at: string;
  verification_status: string;
  mime_type: string;
  credential_id: number;
  document_type: string;
  storage_path: string;
  uploaded_by: number;
  metadata?: {thumbnailPath?: string}
}

type DocumentType = 'license' | 'passport' | 'state_id' | 'military_id' | 'cv' | 
                   'medical_license' | 'compact_license' | 'board_verification' | 'controlled_substance' |
                   'board_cert' | 'cpr_cert' | 'bls_cert' | 'acls_cert' | 'pals_cert' | 
                   'nrp_cert' | 'tncc_cert' | 'specialty_cert' |
                   'employment_verification' | 'reference_letter' | 'case_logs' |
                   'tb_test' | 'chest_xray' | 'hep_b' | 'mmr' | 'varicella' | 
                   'tdap' | 'flu' | 'covid19' | 'drug_screen' | 'n95_fit' | 'physical_exam' |
                   'malpractice_insurance' | 'certificate_of_insurance' |
                   'npi' | 'medicare_medicaid' | 'dea_cert' | 'state_medicaid' |
                   'hipaa' | 'osha' | 'fraud_waste_abuse' | 'workplace_safety' | 'sexual_harassment' |
                   'published_articles' | 'clinical_trials' | 'irb_approvals' |
                   'visa' | 'ead' | 'green_card' | 'ssn' | 'credential_eval';

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<DocumentType | null>(null);
  const [showUploadForm, setShowUploadForm] = useState<Record<DocumentType, boolean>>({});
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const { data: documents = [], isLoading: documentsLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    refetchInterval: false,
  });

  const getDocumentTypeId = (type: DocumentType): number => {
    switch(type) {
      case 'license': return 49;
      case 'passport': return 51;
      case 'state_id': return 52;
      case 'military_id': return 53;
      case 'cv': return 50;
      case 'medical_license': return 54;
      case 'compact_license': return 63;
      case 'board_verification': return 64;
      case 'controlled_substance': return 65;
      case 'board_cert': return 55;
      case 'cpr_cert': return 56;
      case 'bls_cert': return 66;
      case 'acls_cert': return 67;
      case 'pals_cert': return 68;
      case 'nrp_cert': return 69;
      case 'tncc_cert': return 70;
      case 'specialty_cert': return 62;
      case 'employment_verification': return 71;
      case 'reference_letter': return 57;
      case 'case_logs': return 72;
      case 'health_record': return 58;
      case 'vaccination': return 59;
      case 'diploma': return 60;
      case 'transcript': return 61;
      case 'tb_test': return 73;
      case 'chest_xray': return 74;
      case 'hep_b': return 75;
      case 'mmr': return 76;
      case 'varicella': return 77;
      case 'tdap': return 78;
      case 'flu': return 79;
      case 'covid19': return 80;
      case 'drug_screen': return 81;
      case 'n95_fit': return 82;
      case 'physical_exam': return 83;
      case 'malpractice_insurance': return 84;
      case 'certificate_of_insurance': return 85;
      case 'npi': return 86;
      case 'medicare_medicaid': return 87;
      case 'dea_cert': return 88;
      case 'state_medicaid': return 89;
      case 'hipaa': return 90;
      case 'osha': return 91;
      case 'fraud_waste_abuse': return 92;
      case 'workplace_safety': return 93;
      case 'sexual_harassment': return 94;
      case 'published_articles': return 95;
      case 'clinical_trials': return 96;
      case 'irb_approvals': return 97;
      case 'visa': return 98;
      case 'ead': return 99;
      case 'green_card': return 100;
      case 'ssn': return 101;
      case 'credential_eval': return 102;
      default: return 49;
    }
  };

  const getDocumentTypeCode = (type: DocumentType): string => {
    switch(type) {
      case 'license': return 'driver_lic';
      case 'passport': return 'passport';
      case 'state_id': return 'state_id';
      case 'military_id': return 'military_id';
      // Always keep 'cv' as 'cv' - this is special and needs to match exactly for CV processing
      case 'cv': return 'cv';
      // Using the correct database codes for licenses
      case 'medical_license': return 'med_lic';
      case 'compact_license': return 'nurse_lic'; // Using state nursing license as equivalent
      case 'board_verification': return 'prof_reg'; // Using professional registration as equivalent
      case 'controlled_substance': return 'cs_lic';
      case 'board_cert': return 'clin_comp'; // Using clinical competency as equivalent
      // Other certifications
      case 'cpr_cert': return 'clin_comp'; // Map to clinical competency
      case 'bls_cert': return 'clin_comp';
      case 'acls_cert': return 'clin_comp';
      case 'pals_cert': return 'clin_comp';
      case 'nrp_cert': return 'clin_comp';
      case 'tncc_cert': return 'clin_comp';
      case 'specialty_cert': return 'clin_comp';
      // Employment documents
      case 'employment_verification': return 'emp_ver';
      case 'reference_letter': return 'ref_letter';
      case 'case_logs': return 'proc_log';
      // Health records
      case 'health_record': return 'immun_rec';
      case 'vaccination': return 'immun_rec';
      // Education
      case 'diploma': return 'cv'; // No exact match, use CV category
      case 'transcript': return 'cv'; // No exact match, use CV category
      // Health screening
      case 'tb_test': return 'tb_test';
      case 'chest_xray': return 'immun_rec';
      case 'hep_b': return 'immun_rec';
      case 'mmr': return 'immun_rec';
      case 'varicella': return 'immun_rec';
      case 'tdap': return 'immun_rec';
      case 'flu': return 'immun_rec';
      case 'covid19': return 'immun_rec';
      case 'drug_screen': return 'drug_screen';
      case 'n95_fit': return 'immun_rec';
      case 'physical_exam': return 'immun_rec';
      // Insurance
      case 'malpractice_insurance': return 'ins_claim';
      case 'certificate_of_insurance': return 'cov_ver';
      // Credentials
      case 'npi': return 'prof_reg';
      case 'medicare_medicaid': return 'prof_reg';
      case 'dea_cert': return 'dea_lic';
      case 'state_medicaid': return 'prof_reg';
      // Compliance
      case 'hipaa': return 'bg_check'; // No exact match
      case 'osha': return 'bg_check'; // No exact match
      case 'fraud_waste_abuse': return 'bg_check'; // No exact match
      case 'workplace_safety': return 'bg_check'; // No exact match
      case 'sexual_harassment': return 'bg_check'; // No exact match
      // Research
      case 'published_articles': return 'cv'; // No exact match
      case 'clinical_trials': return 'cv'; // No exact match
      case 'irb_approvals': return 'cv'; // No exact match
      // Immigration
      case 'visa': return 'prof_reg';
      case 'ead': return 'prof_reg';
      case 'green_card': return 'prof_reg';
      case 'ssn': return 'ssn';
      case 'credential_eval': return 'cv';
      default: return 'prof_reg';
    }
  };

  const getLatestDocument = (type: DocumentType) => {
    return documents
      .filter(doc => doc.document_type === getDocumentTypeCode(type))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
  };

  const createUploadMutation = (type: DocumentType) => useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', getDocumentTypeCode(type));
      formData.append('documentTypeId', getDocumentTypeId(type).toString());

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded",
        description: `Your ${type.replace('_', ' ')} has been uploaded successfully.`,
      });
      setSelectedFile(null);
      setActiveUploadType(null);
      const fileInput = document.querySelector(`input#${activeUploadType}-file`) as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
      setActiveUploadType(null);
    },
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: number) => {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document deleted",
        description: "The document has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error) => {
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete document",
        variant: "destructive",
      });
    },
  });

  const mutations = {
    license: createUploadMutation('license'),
    passport: createUploadMutation('passport'),
    state_id: createUploadMutation('state_id'),
    military_id: createUploadMutation('military_id'),
    cv: createUploadMutation('cv'),
    medical_license: createUploadMutation('medical_license'),
    compact_license: createUploadMutation('compact_license'),
    board_verification: createUploadMutation('board_verification'),
    controlled_substance: createUploadMutation('controlled_substance'),
    board_cert: createUploadMutation('board_cert'),
    cpr_cert: createUploadMutation('cpr_cert'),
    bls_cert: createUploadMutation('bls_cert'),
    acls_cert: createUploadMutation('acls_cert'),
    pals_cert: createUploadMutation('pals_cert'),
    nrp_cert: createUploadMutation('nrp_cert'),
    tncc_cert: createUploadMutation('tncc_cert'),
    specialty_cert: createUploadMutation('specialty_cert'),
    employment_verification: createUploadMutation('employment_verification'),
    reference_letter: createUploadMutation('reference_letter'),
    case_logs: createUploadMutation('case_logs'),
    health_record: createUploadMutation('health_record'),
    vaccination: createUploadMutation('vaccination'),
    diploma: createUploadMutation('diploma'),
    transcript: createUploadMutation('transcript'),
    tb_test: createUploadMutation('tb_test'),
    chest_xray: createUploadMutation('chest_xray'),
    hep_b: createUploadMutation('hep_b'),
    mmr: createUploadMutation('mmr'),
    varicella: createUploadMutation('varicella'),
    tdap: createUploadMutation('tdap'),
    flu: createUploadMutation('flu'),
    covid19: createUploadMutation('covid19'),
    drug_screen: createUploadMutation('drug_screen'),
    n95_fit: createUploadMutation('n95_fit'),
    physical_exam: createUploadMutation('physical_exam'),
    malpractice_insurance: createUploadMutation('malpractice_insurance'),
    certificate_of_insurance: createUploadMutation('certificate_of_insurance'),
    npi: createUploadMutation('npi'),
    medicare_medicaid: createUploadMutation('medicare_medicaid'),
    dea_cert: createUploadMutation('dea_cert'),
    state_medicaid: createUploadMutation('state_medicaid'),
    hipaa: createUploadMutation('hipaa'),
    osha: createUploadMutation('osha'),
    fraud_waste_abuse: createUploadMutation('fraud_waste_abuse'),
    workplace_safety: createUploadMutation('workplace_safety'),
    sexual_harassment: createUploadMutation('sexual_harassment'),
    published_articles: createUploadMutation('published_articles'),
    clinical_trials: createUploadMutation('clinical_trials'),
    irb_approvals: createUploadMutation('irb_approvals'),
    visa: createUploadMutation('visa'),
    ead: createUploadMutation('ead'),
    green_card: createUploadMutation('green_card'),
    ssn: createUploadMutation('ssn'),
    credential_eval: createUploadMutation('credential_eval'),
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: DocumentType) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setActiveUploadType(type);
    } else {
      setSelectedFile(null);
      setActiveUploadType(null);
    }
  };

  const handleUpload = async (type: DocumentType) => {
    if (!selectedFile || activeUploadType !== type) return;
    try {
      const mutation = mutations[type];
      await mutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const getDocumentsOfType = (type: DocumentType) => {
    const docs = documents
      .filter(doc => doc.document_type === getDocumentTypeCode(type))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    // If this document type doesn't allow multiple, only return the most recent
    if (!allowsMultiple(type)) {
      return docs.slice(0, 1);
    }

    return docs;
  };

  const getCategoryDocumentTypes = (categoryName: string): DocumentType[] => {
    switch (categoryName) {
      case "Identification":
        return ['license', 'passport', 'state_id', 'military_id'];
      case "Professional Experience":
        return ['cv', 'employment_verification', 'reference_letter', 'case_logs'];
      case "Education":
        return ['diploma', 'transcripts', 'specialty_training'];
      case "Licenses":
        return ['medical_license', 'compact_license', 'board_verification', 'controlled_substance'];
      case "Certifications":
        return ['bls_cert', 'acls_cert', 'pals_cert', 'nrp_cert', 'tncc_cert', 'specialty_cert', 'board_cert', 'cpr_cert'];
      case "Professional References":
        return ['reference_letter'];
      case "Screening and Health":
        return ['tb_test', 'chest_xray', 'hep_b', 'mmr', 'varicella', 'tdap', 'flu', 'covid19', 'drug_screen', 'n95_fit', 'physical_exam'];
      case "Medical Employment":
        return ['employment_verification', 'reference_letter'];
      case "Insurance":
        return ['malpractice_insurance', 'certificate_of_insurance'];
      case "Teaching":
        return [];
      case "Payer Credentials":
        return ['npi', 'medicare_medicaid', 'dea_cert', 'state_medicaid'];
      case "Skills & Interests":
        return [];
      case "Compliance":
        return ['hipaa', 'osha', 'fraud_waste_abuse', 'workplace_safety', 'sexual_harassment'];
      case "Professional Activities":
        return [];
      case "Research":
        return ['published_articles', 'clinical_trials', 'irb_approvals'];
      case "Additional Qualifications":
        return [];
      case "Immigration":
        return ['visa', 'ead', 'green_card', 'ssn', 'credential_eval'];
      default:
        return [];
    }
  };

  const getDocumentTypeDisplayName = (type: DocumentType): string => {
    const displayNames: Record<DocumentType, string> = {
      'license': "Driver's License",
      'passport': "Passport",
      'state_id': "State ID",
      'military_id': "Military ID",
      'cv': "CV/Resume",
      'medical_license': "Medical License",
      'compact_license': "Compact License",
      'board_verification': "Board Verification",
      'controlled_substance': "Controlled Substance",
      'board_cert': "Board Certification",
      'cpr_cert': "CPR Certification",
      'bls_cert': "BLS Certification",
      'acls_cert': "ACLS Certification",
      'pals_cert': "PALS Certification",
      'nrp_cert': "NRP Certification",
      'tncc_cert': "TNCC Certification",
      'specialty_cert': "Specialty Certification",
      'employment_verification': "Employment Verification",
      'reference_letter': "Reference Letter",
      'case_logs': "Case Logs",
      'tb_test': "TB Test",
      'chest_xray': "Chest X-ray",
      'hep_b': "Hepatitis B",
      'mmr': "MMR Vaccine",
      'varicella': "Varicella Vaccine",
      'tdap': "Tdap Vaccine",
      'flu': "Flu Vaccine",
      'covid19': "COVID-19 Vaccine",
      'drug_screen': "Drug Screen",
      'n95_fit': "N95 Fit Test",
      'physical_exam': "Physical Exam",
      'malpractice_insurance': "Malpractice Insurance",
      'certificate_of_insurance': "Certificate of Insurance",
      'npi': "NPI Number",
      'medicare_medicaid': "Medicare/Medicaid",
      'dea_cert': "DEA Certificate",
      'state_medicaid': "State Medicaid",
      'hipaa': "HIPAA Training",
      'osha': "OSHA Training",
      'fraud_waste_abuse': "Fraud, Waste & Abuse",
      'workplace_safety': "Workplace Safety",
      'sexual_harassment': "Sexual Harassment Training",
      'published_articles': "Published Articles",
      'clinical_trials': "Clinical Trials",
      'irb_approvals': "IRB Approvals",
      'visa': "Visa",
      'ead': "Employment Authorization",
      'green_card': "Green Card",
      'ssn': "Social Security Verification",
      'credential_eval': "Credential Evaluation",
      'diploma': "Diploma or Degree Certificate",
      'transcripts': "Official Transcripts", 
      'specialty_training': "Specialty Training Certificates"
    };
    return displayNames[type] || type;
  };

  const renderCategorySubItems = (categoryName: string) => {
    const docTypes = getCategoryDocumentTypes(categoryName);
    if (docTypes.length === 0) return null;

    // Separate completed and pending documents
    const pendingDocs = docTypes.filter(type => getDocumentsOfType(type).length === 0);
    const completedDocs = docTypes.filter(type => getDocumentsOfType(type).length > 0);

    const allDocs = [...pendingDocs, ...completedDocs];

    return (
      <div className="mt-1 text-xs text-gray-600 leading-relaxed">
        {allDocs.map((type, index) => {
          const hasDocument = getDocumentsOfType(type).length > 0;
          const displayName = getDocumentTypeDisplayName(type);
          
          return (
            <span key={type} className="inline-flex items-center">
              {hasDocument ? (
                <span className="text-green-600">{displayName}</span>
              ) : (
                <span className="text-gray-500 font-semibold">{displayName}</span>
              )}
              {index < allDocs.length - 1 && <span className="mx-1">•</span>}
            </span>
          );
        })}
      </div>
    );
  };

  // Check if identification section is completed (has documents with first/last name)
  const isIdentificationCompleted = () => {
    const identificationTypes: DocumentType[] = ['license', 'passport', 'state_id', 'military_id'];
    
    for (const type of identificationTypes) {
      const docs = getDocumentsOfType(type);
      for (const doc of docs) {
        // Check if document has extracted data with first and last name
        if (doc.metadata?.extractedData) {
          const extractedData = doc.metadata.extractedData;
          
          // Check for firstName and lastName fields (for structured data)
          if (extractedData.firstName && extractedData.lastName) {
            return true;
          }
          
          // Check for name patterns in text-based extracted data
          if (typeof extractedData === 'string') {
            const hasFirstName = /First\s*Name\s*:\s*\S+|Name\s*:\s*\S+\s+\S+/.test(extractedData);
            const hasLastName = /Last\s*Name\s*:\s*\S+|Name\s*:\s*\S+\s+\S+/.test(extractedData);
            if (hasFirstName && hasLastName) {
              return true;
            }
          }
        }
        
        // Temporary: show as completed if any ID document exists (for testing the visual)
        // This will be replaced with proper metadata checking once documents are processed
        if (docs.length > 0) {
          return true;
        }
      }
    }
    
    return false;
  };

  const allowsMultiple = (type: DocumentType): boolean => {
    return [
      'diploma',
      'transcript',
      'specialty_cert',
      'employment_verification',
      'reference_letter',
      'case_logs',
      'tb_test',
      'chest_xray',
      'hep_b',
      'mmr',
      'varicella',
      'tdap',
      'flu',
      'covid19',
      'drug_screen',
      'n95_fit',
      'physical_exam',
      'malpractice_insurance',
      'certificate_of_insurance',
      'published_articles',
      'clinical_trials',
      'irb_approvals'
    ].includes(type);
  };

  const DocumentPreview: FC<{ document: Document }> = ({ document }) => {
    const [isViewerOpen, setIsViewerOpen] = React.useState(false);
    const { data: urlData } = useQuery({
      queryKey: [`/api/documents/${document.id}/url`],
      enabled: true,
      refetchInterval: false
    });

    // Check if it's a PDF document - check both mime type and filename extension
    const isPDF = document.mime_type.includes('pdf') || 
                 document.file_name.toLowerCase().endsWith('.pdf') ||
                 (document.metadata?.thumbnailPath && document.metadata.thumbnailPath.includes('OPE'));
    
    // For PDFs, use a nice PDF icon instead of trying to fetch a thumbnail
    // This avoids any server-side thumbnail generation issues
    const thumbnailUrl = isPDF ? 
      '/pdf-icon.svg' : // Use our custom PDF icon for PDF files
      document.metadata?.thumbnailPath ? 
        `/api/documents/thumbnail/${encodeURIComponent(document.metadata.thumbnailPath)}` : 
        null;

    if (!urlData?.url) return null;
    const previewStyle = "w-[160px] h-[100px] overflow-hidden border rounded-lg shadow-sm bg-white cursor-pointer";

    return (
      <div className="flex-none">
        <div className="flex items-start gap-2">
          <div 
            className={previewStyle}
            onClick={() => setIsViewerOpen(true)}
          >
            
            {isPDF ? (
              document.metadata?.thumbnailPath ? (
                // Show the generated PDF thumbnail if available
                <img 
                  src={`/api/documents/thumbnail/${document.id}`}
                  alt="PDF thumbnail"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    // Fallback to PDF icon if thumbnail loading fails
                    (e.target as HTMLImageElement).src = "/pdf-icon.svg";
                    (e.target as HTMLImageElement).className = "w-full h-full object-contain p-2";
                  }}
                />
              ) : (
                // Use the PDF icon as fallback
                <img 
                  src="/pdf-icon.svg"
                  alt="PDF preview"
                  className="w-full h-full object-contain p-2"
                />
              )
            ) : (
              <img 
                src={urlData.url}
                alt="Document preview"
                className="w-full h-full object-contain"
              />
            )}
          </div>
          <Button
            variant="destructive"
            size="icon"
            className="h-8 w-8"
            onClick={() => deleteDocumentMutation.mutate(document.id)}
            disabled={deleteDocumentMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        <DocumentViewerModal
          isOpen={isViewerOpen}
          onClose={() => setIsViewerOpen(false)}
          documentUrl={urlData.url}
          mimeType={document.mime_type}
        />
      </div>
    );
  };

  const renderUploadComponent = (type: DocumentType, title: string) => {
    const docs = getDocumentsOfType(type);
    const canAddMore = allowsMultiple(type);
    // For multiple-document types, show form only when explicitly requested or no documents exist
    const showForm = canAddMore ? (showUploadForm[type] || docs.length === 0) : true;

    return (
      <Step
        title={
          <div className="flex items-center gap-2">
            <span>{title}</span>
            {docs.length > 0 && (
              <span className="text-sm text-muted-foreground font-normal">
                {format(new Date(docs[0].created_at), 'MMM d, yyyy h:mm a')}
              </span>
            )}
          </div>
        }
        isActive={true}
        hasDocument={docs.length > 0}
      >
        <div className="pl-6 flex flex-col gap-4">
          <div className="space-y-4">
            {docs.map((doc) => (
              <DocumentPreview 
                key={doc.id} 
                document={doc}
              />
            ))}
          </div>

          {showForm && (
            <div className="flex items-center gap-4">
              <div className="w-64">
                <Input
                  id={`${type}-file`}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => handleFileSelect(e, type)}
                  disabled={mutations[type].isPending}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => handleUpload(type)}
                disabled={!selectedFile || activeUploadType !== type || mutations[type].isPending}
              >
                {mutations[type].isPending ? (
                  <>
                    <Upload className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload {!canAddMore && docs.length > 0 ? "New Version" : ""}
                  </>
                )}
              </Button>
            </div>
          )}

          {!showForm && canAddMore && docs.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => setShowUploadForm(prev => ({ ...prev, [type]: true }))}
              className="w-fit"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another {title}
            </Button>
          )}
        </div>
      </Step>
    );
  };

  if (categoriesLoading || documentsLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto p-8">
      <Card>
        <CardContent className="pt-6">
          <Stepper className="relative">
            {categories?.map((category) => {
              // Check if this category is completed
              const isCompleted = category.name === "Identification" ? isIdentificationCompleted() : false;
              
              // Check if this category has been visited (has any documents)
              const hasAnyDocuments = () => {
                // Get all document types for this category and check if any have documents
                const categoryDocTypes = getCategoryDocumentTypes(category.name);
                return categoryDocTypes.some(type => getDocumentsOfType(type).length > 0);
              };
              const isVisited = hasAnyDocuments();
              
              return (
                <Step
                  key={category.id}
                  title={
                    <div>
                      <div>{category.name}</div>
                      {renderCategorySubItems(category.name)}
                    </div>
                  }
                  isActive={false}
                  isCompleted={isCompleted}
                  isVisited={isVisited}
                >
                <div className="mt-2">
                  <div className="space-y-6">
                    {category.name === "Identification" && (
                      <>
                        {renderUploadComponent('license', "Driver's License")}
                        {renderUploadComponent('passport', "Passport")}
                        {renderUploadComponent('state_id', "State ID")}
                        {renderUploadComponent('military_id', "Military ID")}
                      </>
                    )}
                    {category.name === "Professional Experience" && (
                      <>
                        {renderUploadComponent('cv', "CV/Resume")}
                        {renderUploadComponent('employment_verification', "Employment Verification Letter")}
                        {renderUploadComponent('reference_letter', "Letter of Reference")}
                        {renderUploadComponent('case_logs', "Case Logs")}
                      </>
                    )}
                    {category.name === "Education" && (
                      <>
                        {renderUploadComponent('diploma', "Diploma or Degree Certificate")}
                        {renderUploadComponent('transcript', "Official Transcripts")}
                        {renderUploadComponent('specialty_cert', "Specialty Training Certificates")}
                      </>
                    )}
                    {category.name === "Licenses" && (
                      <>
                        {renderUploadComponent('medical_license', "State Nursing/Medical License")}
                        {renderUploadComponent('compact_license', "Compact Nursing License (eNLC verification)")}
                        {renderUploadComponent('board_verification', "State Board License Verification")}
                        {renderUploadComponent('controlled_substance', "Controlled Substance Registration")}
                      </>
                    )}
                    {category.name === "Certifications" && (
                      <>
                        {renderUploadComponent('bls_cert', "Basic Life Support (BLS) Certification")}
                        {renderUploadComponent('acls_cert', "Advanced Cardiac Life Support (ACLS) Certification")}
                        {renderUploadComponent('pals_cert', "Pediatric Advanced Life Support (PALS) Certification")}
                        {renderUploadComponent('nrp_cert', "Neonatal Resuscitation Program (NRP) Certification")}
                        {renderUploadComponent('tncc_cert', "Trauma Nursing Core Course (TNCC) Certification")}
                        {renderUploadComponent('specialty_cert', "Specialty Certification (e.g., CCRN, CNOR, CEN)")}
                        {renderUploadComponent('board_cert', "Board Certification")}
                        {renderUploadComponent('cpr_cert', "CPR Certification")}
                      </>
                    )}
                    {category.name === "Professional References" && (
                      <>
                        {renderUploadComponent('reference_letter', "Reference Letters")}
                      </>
                    )}
                    {category.name === "Health Records" && (
                      <>
                        {renderUploadComponent('health_record', "Health Records")}
                        {renderUploadComponent('vaccination', "Vaccination Records")}
                      </>
                    )}
                    {category.name === "Screening and Health" && (
                      <>
                        {renderUploadComponent('physical_exam', "Physical Exam Form (within the past 12 months)")}
                        {renderUploadComponent('tb_test', "TB Test Results (PPD or QuantiFERON)")}
                        {renderUploadComponent('chest_xray', "Chest X-Ray (if PPD positive)")}
                        {renderUploadComponent('hep_b', "Hepatitis B Vaccination Record or Declination Form")}
                        {renderUploadComponent('mmr', "MMR (Measles, Mumps, Rubella) Vaccination Record")}
                        {renderUploadComponent('varicella', "Varicella (Chickenpox) Immunization Record or Titer")}
                        {renderUploadComponent('tdap', "Tdap (Tetanus, Diphtheria, Pertussis) Vaccination Record")}
                        {renderUploadComponent('flu', "Influenza Vaccine Record")}
                        {renderUploadComponent('covid19', "COVID-19 Vaccine Record or Declination Form")}
                        {renderUploadComponent('drug_screen', "Drug Screening Results")}
                        {renderUploadComponent('n95_fit', "N95 Mask Fit Test Record")}
                      </>
                    )}
                    {category.name === "Insurance" && (
                      <>
                        {renderUploadComponent('malpractice_insurance', "Malpractice Insurance Certificate (Proof of coverage)")}
                        {renderUploadComponent('certificate_of_insurance', "Certificate of Insurance (COI)")}
                      </>
                    )}
                    {category.name === "Payer Credentials" && (
                      <>
                        {renderUploadComponent('npi', "National Provider Identifier (NPI) Confirmation")}
                        {renderUploadComponent('medicare_medicaid', "Medicare/Medicaid Enrollment Verification")}
                        {renderUploadComponent('dea_cert', "DEA Certificate")}
                        {renderUploadComponent('state_medicaid', "State Medicaid Provider Number Verification")}
                      </>
                    )}
                    {category.name === "Compliance" && (
                      <>
                        {renderUploadComponent('hipaa', "HIPAA Training Certificate")}
                        {renderUploadComponent('osha', "OSHA Compliance Certificate")}
                        {renderUploadComponent('fraud_waste_abuse', "Fraud, Waste & Abuse Training Certificate")}
                        {renderUploadComponent('workplace_safety', "Workplace Safety Training Certificate")}
                        {renderUploadComponent('sexual_harassment', "Sexual Harassment Prevention Training Certificate")}
                      </>
                    )}
                    {category.name === "Research" && (
                      <>
                        {renderUploadComponent('published_articles', "Published Articles / Research Papers")}
                        {renderUploadComponent('clinical_trials', "Clinical Trials Participation Documentation")}
                        {renderUploadComponent('irb_approvals', "Institutional Review Board (IRB) Approvals")}
                      </>
                    )}
                    {category.name === "Immigration" && (
                      <>
                        {renderUploadComponent('visa', "Visa (H-1B, TN Visa, J-1, or Other Work Authorization)")}
                        {renderUploadComponent('ead', "Employment Authorization Document (EAD)")}
                        {renderUploadComponent('green_card', "Green Card")}
                        {renderUploadComponent('ssn', "Social Security Verification Letter")}
                        {renderUploadComponent('credential_eval', "Credential Evaluation Report")}
                      </>
                    )}
                  </div>
                </div>
                </Step>
              );
            })}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}

export default Documents;