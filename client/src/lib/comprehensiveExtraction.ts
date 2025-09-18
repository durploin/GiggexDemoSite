// Comprehensive document extraction system that intelligently categorizes content from MOST RECENT uploads only
export function extractAndCategorizeContent(documents: any[]): Record<string, string[]> {
  const sections: Record<string, string[]> = {
    "Identification": [],
    "Professional Experience": [],
    "Education": [],
    "Licenses": [],
    "Certifications": [],
    "Professional References": [],
    "Health Records": [],
    "Screening and Health": [],
    "Medical Employment": [],
    "Insurance": [],
    "Teaching": [],
    "Payer Credentials": [],
    "Skills & Interests": [],
    "Compliance": [],
    "Professional Activities": [],
    "Research": [],
    "Additional Qualifications": [],
    "Immigration": []
  };

  if (!documents || documents.length === 0) return sections;

  // Filter to get only the MOST RECENT upload of each document type
  const mostRecentDocuments = getMostRecentDocuments(documents);

  mostRecentDocuments.forEach((doc: any) => {
    let lines: string[] = [];
    
    // Handle both string and object extractedData
    if (doc.metadata?.extractedData) {
      if (typeof doc.metadata.extractedData === 'string') {
        // Legacy string format
        const data = doc.metadata.extractedData;
        lines = data.split('\n').map((line: string) => line.trim()).filter((line: string) => line);
      } else if (typeof doc.metadata.extractedData === 'object') {
        // Modern object format - extract relevant fields
        const extracted = doc.metadata.extractedData;
        
        // Extract personal info
        if (extracted.personalInfo) {
          const info = extracted.personalInfo;
          if (info.name) lines.push(`Name: ${info.name}`);
          if (info.email) lines.push(`Email: ${info.email}`);
          if (info.phone) lines.push(`Phone: ${info.phone}`);
          if (info.location && info.location !== 'Unavailable') lines.push(`Location: ${info.location}`);
        }
        
        // Extract education
        if (extracted.education && Array.isArray(extracted.education)) {
          extracted.education.forEach((edu: any) => {
            if (edu.degree && edu.institution) {
              lines.push(`Education: ${edu.degree} from ${edu.institution} (${edu.year || 'Unknown year'})`);
            }
          });
        }
        
        // Extract other sections
        if (extracted.otherSections) {
          Object.entries(extracted.otherSections).forEach(([key, value]) => {
            if (Array.isArray(value)) {
              value.forEach(item => lines.push(`${key}: ${item}`));
            } else if (typeof value === 'string') {
              lines.push(`${key}: ${value}`);
            }
          });
        }
      }
    }
    
    if (lines.length > 0) {
      // Process each line with intelligent categorization
      lines.forEach((line: string) => {
        const lowerLine = line.toLowerCase();
        
        // IDENTIFICATION - Personal info, contact details, IDs
        if (lowerLine.includes('name:') || lowerLine.includes('address:') || 
            lowerLine.includes('phone:') || lowerLine.includes('email:') ||
            lowerLine.includes('birth') || lowerLine.includes('license number') ||
            lowerLine.includes('passport') || lowerLine.includes('id number') ||
            lowerLine.includes('height:') || lowerLine.includes('weight:') ||
            lowerLine.includes('sex:') || lowerLine.includes('nationality:')) {
          sections['Identification'].push(line);
        }
        
        // PROFESSIONAL EXPERIENCE - Work history, employment, job roles
        else if (lowerLine.includes('experience') || lowerLine.includes('employment') ||
                 lowerLine.includes('worked') || lowerLine.includes('position') ||
                 lowerLine.includes('job') || lowerLine.includes('role') ||
                 lowerLine.includes('years') || lowerLine.includes('hospital') ||
                 lowerLine.includes('clinic') || lowerLine.includes('nurse') ||
                 lowerLine.includes('medical') || lowerLine.includes('healthcare') ||
                 (lowerLine.includes('completed') && lowerLine.includes('evaluation'))) {
          sections['Professional Experience'].push(line);
        }
        
        // EDUCATION - Degrees, schools, training programs, courses
        else if (lowerLine.includes('education') || lowerLine.includes('degree') ||
                 lowerLine.includes('university') || lowerLine.includes('college') ||
                 lowerLine.includes('school') || lowerLine.includes('program') ||
                 lowerLine.includes('curriculum') || lowerLine.includes('training') ||
                 lowerLine.includes('course') || lowerLine.includes('study') ||
                 lowerLine.includes('graduated') || lowerLine.includes('bachelor') ||
                 lowerLine.includes('master') || lowerLine.includes('diploma')) {
          sections['Education'].push(line);
        }
        
        // LICENSES - Professional licenses, registrations, permit numbers
        else if (lowerLine.includes('license') || lowerLine.includes('registration') ||
                 lowerLine.includes('permit') || lowerLine.includes('authorized') ||
                 lowerLine.includes('board') || lowerLine.includes('state license') ||
                 lowerLine.includes('medical license') || lowerLine.includes('rn license')) {
          sections['Licenses'].push(line);
        }
        
        // CERTIFICATIONS - Professional certifications, CPR, BLS, ACLS, etc.
        else if (lowerLine.includes('certification') || lowerLine.includes('certified') ||
                 lowerLine.includes('cpr') || lowerLine.includes('bls') ||
                 lowerLine.includes('acls') || lowerLine.includes('pals') ||
                 lowerLine.includes('certificate') || lowerLine.includes('specialty') ||
                 lowerLine.includes('board certified') || lowerLine.includes('credential') ||
                 lowerLine.includes('basic life support') || lowerLine.includes('aed')) {
          sections['Certifications'].push(line);
        }
        
        // SCREENING AND HEALTH - Vaccinations, TB tests, drug screens, physicals
        else if (lowerLine.includes('vaccination') || lowerLine.includes('immunization') ||
                 lowerLine.includes('vaccine') || lowerLine.includes('tb test') ||
                 lowerLine.includes('tuberculosis') || lowerLine.includes('drug screen') ||
                 lowerLine.includes('physical') || lowerLine.includes('health check') ||
                 lowerLine.includes('hepatitis') || lowerLine.includes('flu shot') ||
                 lowerLine.includes('covid') || lowerLine.includes('screening')) {
          sections['Screening and Health'].push(line);
        }
        
        // INSURANCE - Malpractice, liability, professional insurance
        else if (lowerLine.includes('insurance') || lowerLine.includes('malpractice') ||
                 lowerLine.includes('liability') || lowerLine.includes('coverage') ||
                 lowerLine.includes('policy') || lowerLine.includes('premium')) {
          sections['Insurance'].push(line);
        }
        
        // PAYER CREDENTIALS - Medicare, Medicaid, NPI numbers
        else if (lowerLine.includes('medicare') || lowerLine.includes('medicaid') ||
                 lowerLine.includes('npi') || lowerLine.includes('provider number') ||
                 lowerLine.includes('enrollment') || lowerLine.includes('payer')) {
          sections['Payer Credentials'].push(line);
        }
        
        // PROFESSIONAL ACTIVITIES - Memberships, committees, conferences
        else if (lowerLine.includes('member') || lowerLine.includes('committee') ||
                 lowerLine.includes('conference') || lowerLine.includes('association') ||
                 lowerLine.includes('society') || lowerLine.includes('board') ||
                 lowerLine.includes('organization') || lowerLine.includes('activity')) {
          sections['Professional Activities'].push(line);
        }
        
        // RESEARCH - Publications, studies, clinical trials
        else if (lowerLine.includes('research') || lowerLine.includes('publication') ||
                 lowerLine.includes('study') || lowerLine.includes('trial') ||
                 lowerLine.includes('paper') || lowerLine.includes('journal') ||
                 lowerLine.includes('abstract') || lowerLine.includes('presentation')) {
          sections['Research'].push(line);
        }
        
        // IMMIGRATION - Visa status, work authorization
        else if (lowerLine.includes('visa') || lowerLine.includes('work authorization') ||
                 lowerLine.includes('citizenship') || lowerLine.includes('green card') ||
                 lowerLine.includes('immigration') || lowerLine.includes('passport')) {
          sections['Immigration'].push(line);
        }
        
        // SKILLS & INTERESTS - Languages, technical skills, hobbies
        else if (lowerLine.includes('skill') || lowerLine.includes('language') ||
                 lowerLine.includes('fluent') || lowerLine.includes('proficient') ||
                 lowerLine.includes('interest') || lowerLine.includes('hobby') ||
                 lowerLine.includes('software') || lowerLine.includes('technology')) {
          sections['Skills & Interests'].push(line);
        }
        
        // ADDITIONAL QUALIFICATIONS - Awards, honors, achievements
        else if (lowerLine.includes('award') || lowerLine.includes('honor') ||
                 lowerLine.includes('achievement') || lowerLine.includes('recognition') ||
                 lowerLine.includes('scholarship') || lowerLine.includes('dean') ||
                 lowerLine.includes('magna') || lowerLine.includes('summa') ||
                 lowerLine.includes('distinction')) {
          sections['Additional Qualifications'].push(line);
        }
        
        // If line contains meaningful content but doesn't match above, add to most relevant section
        else if (line.length > 10 && !line.includes('Document') && !line.includes('Status:') && 
                 !line.includes('Uploaded:') && !line.includes('Type:')) {
          // Use document type as hint for categorization
          if (doc.document_type === 'bls_cert' || doc.document_type === 'clin_comp') {
            sections['Certifications'].push(line);
          } else if (doc.document_type === 'academic_transcript' || doc.document_type === 'diploma') {
            sections['Education'].push(line);
          } else if (doc.document_type === 'driver_lic' || doc.document_type === 'state_id' || doc.document_type === 'passport') {
            sections['Identification'].push(line);
          } else {
            // Default to Professional Experience for unclassified meaningful content
            sections['Professional Experience'].push(line);
          }
        }
      });
      
    } else if (!doc.metadata?.extractedData) {
      // Document hasn't been processed yet - add placeholder WITHOUT document name
      const docInfo = `Document processing required - content will appear here once extracted`;
      
      // Categorize by document type
      if (doc.document_type === 'academic_transcript' || doc.document_type === 'diploma') {
        sections['Education'].push(docInfo);
      } else if (doc.document_type === 'bls_cert' || doc.document_type === 'clin_comp') {
        sections['Certifications'].push(docInfo);
      } else if (doc.document_type === 'driver_lic' || doc.document_type === 'state_id' || doc.document_type === 'passport') {
        sections['Identification'].push(docInfo);
      } else {
        sections['Professional Experience'].push(docInfo);
      }
    }
  });

  return sections;
}

// Helper function to get only the most recent upload of each document type
function getMostRecentDocuments(documents: any[]): any[] {
  const documentTypeMap = new Map<string, any>();
  
  documents.forEach((doc: any) => {
    const docType = doc.document_type || 'unknown';
    const currentDoc = documentTypeMap.get(docType);
    
    if (!currentDoc) {
      documentTypeMap.set(docType, doc);
    } else {
      // Compare upload dates - keep the most recent
      const currentDate = new Date(currentDoc.uploaded_at || currentDoc.created_at || 0);
      const newDate = new Date(doc.uploaded_at || doc.created_at || 0);
      
      if (newDate > currentDate) {
        documentTypeMap.set(docType, doc);
      }
    }
  });
  
  return Array.from(documentTypeMap.values());
}