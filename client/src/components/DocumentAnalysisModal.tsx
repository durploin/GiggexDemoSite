// Advanced document analysis modal
import { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import { ProgressIndicator } from "@/components/ui/progress";
import { ActionButtons } from "@/components/ui/action-buttons";
import { ConfidenceScore } from "@/components/ui/confidence-score";
import { ExtractedFields } from "@/components/ui/extracted-fields";
import { ValidationResults } from "@/components/ui/validation-results";
import { DocumentPreview } from "@/components/ui/document-preview";

interface DocumentAnalysisModalProps {
  document: any; // Replace 'any' with the actual document type
  onAnalysisComplete: () => void;
}

interface AnalysisState {
  status: 'pending' | 'inProgress' | 'completed' | 'failed';
  progress: number;
  results: any | null; // Replace 'any' with the actual results type
}

const getAnalysisProgress = async (documentId: any) => {
  // Replace with actual API call to get progress
  // For demonstration purposes, we'll simulate progress
  return new Promise(resolve => {
    setTimeout(() => {
      const progress = Math.min(Math.random() * 100, 100);
      const status = progress === 100 ? 'completed' : 'inProgress';
      resolve({ percentage: progress, status });
    }, 1000);
  });
};

const approveDocument = async (documentId: any) => {
  // Replace with actual API call to approve document
  console.log(`Document ${documentId} approved`);
};

const rejectDocument = async (documentId: any) => {
  // Replace with actual API call to reject document
  console.log(`Document ${documentId} rejected`);
};


export function DocumentAnalysisModal({ document, onAnalysisComplete }: DocumentAnalysisModalProps) {
  const [analysisState, setAnalysisState] = useState<AnalysisState>({
    status: 'pending',
    progress: 0,
    results: null
  });

  // Real-time analysis progress tracking
  useEffect(() => {
    const trackProgress = async () => {
      const progress = await getAnalysisProgress(document.id);
      setAnalysisState(prev => ({
        ...prev,
        progress: progress.percentage,
        status: progress.status
      }));
    };

    const interval = setInterval(trackProgress, 1000);
    return () => clearInterval(interval);
  }, [document.id]);

  // Rich analysis results display
  const renderResults = () => {
    if (!analysisState.results) return null;

    return (
      <div className="analysis-results">
        <ConfidenceScore score={analysisState.results.confidence} />
        <ExtractedFields fields={analysisState.results.extractedFields} />
        <ValidationResults validation={analysisState.results.validation} />
        <DocumentPreview
          content={analysisState.results.content}
          highlights={analysisState.results.highlights}
        />
      </div>
    );
  };

  return (
    <Modal>
      <ProgressIndicator progress={analysisState.progress} />
      {renderResults()}
      <ActionButtons
        onApprove={() => approveDocument(document.id)}
        onReject={() => rejectDocument(document.id)}
        disabled={analysisState.status !== 'completed'}
      />
    </Modal>
  );
}