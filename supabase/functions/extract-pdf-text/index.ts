// @ts-ignore: Deno types
import { createClient } from 'npm:@supabase/supabase-js@2'
// @ts-ignore: PDF parser
import pdfParse from 'npm:pdf-parse@1.1.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Structured extraction interface for tender requirements
interface StructuredTenderData {
  // Basic Information
  tenderTitle: string;
  tenderNumber: string;
  issuingOrganization: string;

  // Timeline
  submissionDeadline: string;
  projectDuration: string;

  // Financial
  estimatedValue: string;
  emdAmount: string;
  performanceGuarantee: string;

  // Technical Requirements
  technicalSpecifications: string[];
  requiredCertifications: string[];
  experienceRequirements: string[];

  // Eligibility Criteria
  eligibilityCriteria: string[];
  companyRequirements: string[];

  // Project Details
  scopeOfWork: string;
  deliverables: string[];
  location: string;

  // Contact Information
  contactDetails: string[];

  // Additional Information
  penaltyClauses: string[];
  paymentTerms: string[];
  specialConditions: string[];
}

// Function to extract structured information from tender text
function extractStructuredData(text: string): StructuredTenderData {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);

  const result: StructuredTenderData = {
    tenderTitle: '',
    tenderNumber: '',
    issuingOrganization: '',
    submissionDeadline: '',
    projectDuration: '',
    estimatedValue: '',
    emdAmount: '',
    performanceGuarantee: '',
    technicalSpecifications: [],
    requiredCertifications: [],
    experienceRequirements: [],
    eligibilityCriteria: [],
    companyRequirements: [],
    scopeOfWork: '',
    deliverables: [],
    location: '',
    contactDetails: [],
    penaltyClauses: [],
    paymentTerms: [],
    specialConditions: []
  };

  // Extract basic information
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    const originalLine = lines[i];

    // Tender title (usually in first few lines or after "tender for")
    if (!result.tenderTitle && (
      line.includes('tender for') ||
      line.includes('rfp for') ||
      line.includes('request for proposal') ||
      (i < 5 && originalLine.length > 20 && originalLine.length < 200)
    )) {
      result.tenderTitle = originalLine;
    }

    // Tender number
    if (line.includes('tender no') || line.includes('rfp no') || line.includes('tender id')) {
      result.tenderNumber = originalLine;
    }

    // Organization
    if (line.includes('issued by') || line.includes('organization') || line.includes('department')) {
      result.issuingOrganization = originalLine;
    }

    // Deadlines
    if (line.includes('last date') || line.includes('submission deadline') || line.includes('due date')) {
      result.submissionDeadline = originalLine;
    }

    // Financial information
    if (line.includes('estimated cost') || line.includes('project value') || line.includes('contract value')) {
      result.estimatedValue = originalLine;
    }

    if (line.includes('emd') || line.includes('earnest money') || line.includes('bid security')) {
      result.emdAmount = originalLine;
    }

    if (line.includes('performance guarantee') || line.includes('performance security')) {
      result.performanceGuarantee = originalLine;
    }

    // Location
    if (line.includes('location') || line.includes('site') || line.includes('venue')) {
      result.location = originalLine;
    }

    // Contact details
    if (line.includes('contact') || line.includes('email') || line.includes('phone') || line.includes('@')) {
      result.contactDetails.push(originalLine);
    }
  }

  // Extract sections based on keywords
  const sections = extractSections(text);

  result.technicalSpecifications = sections.technical;
  result.requiredCertifications = sections.certifications;
  result.experienceRequirements = sections.experience;
  result.eligibilityCriteria = sections.eligibility;
  result.companyRequirements = sections.companyReqs;
  result.deliverables = sections.deliverables;
  result.penaltyClauses = sections.penalties;
  result.paymentTerms = sections.payments;
  result.specialConditions = sections.conditions;
  result.scopeOfWork = sections.scope;

  return result;
}

// Function to extract sections based on keywords
function extractSections(text: string) {
  const sections = {
    technical: [] as string[],
    certifications: [] as string[],
    experience: [] as string[],
    eligibility: [] as string[],
    companyReqs: [] as string[],
    deliverables: [] as string[],
    penalties: [] as string[],
    payments: [] as string[],
    conditions: [] as string[],
    scope: ''
  };

  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    const originalLine = lines[i];

    // Technical specifications
    if (line.includes('technical') || line.includes('specification') || line.includes('requirement')) {
      sections.technical.push(originalLine);
    }

    // Certifications
    if (line.includes('certification') || line.includes('iso') || line.includes('license') || line.includes('accreditation')) {
      sections.certifications.push(originalLine);
    }

    // Experience requirements
    if (line.includes('experience') || line.includes('years') || line.includes('similar work') || line.includes('past projects')) {
      sections.experience.push(originalLine);
    }

    // Eligibility criteria
    if (line.includes('eligibility') || line.includes('eligible') || line.includes('qualification') || line.includes('criteria')) {
      sections.eligibility.push(originalLine);
    }

    // Company requirements
    if (line.includes('company') || line.includes('firm') || line.includes('organization') || line.includes('turnover')) {
      sections.companyReqs.push(originalLine);
    }

    // Deliverables
    if (line.includes('deliverable') || line.includes('output') || line.includes('milestone') || line.includes('completion')) {
      sections.deliverables.push(originalLine);
    }

    // Penalty clauses
    if (line.includes('penalty') || line.includes('liquidated damages') || line.includes('fine') || line.includes('deduction')) {
      sections.penalties.push(originalLine);
    }

    // Payment terms
    if (line.includes('payment') || line.includes('advance') || line.includes('milestone payment') || line.includes('invoice')) {
      sections.payments.push(originalLine);
    }

    // Special conditions
    if (line.includes('condition') || line.includes('clause') || line.includes('terms') || line.includes('special')) {
      sections.conditions.push(originalLine);
    }

    // Scope of work (look for longer descriptive sections)
    if ((line.includes('scope') || line.includes('work description') || line.includes('project description')) &&
        originalLine.length > 50) {
      sections.scope = originalLine;
    }
  }

  return sections;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const startTime = Date.now()
    console.log('Starting enhanced PDF text extraction process...')
    
    const formData = await req.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      console.error('No file provided in request')
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'No file provided' 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      )
    }

    console.log('Processing file:', file.name, 'Size:', file.size, 'Type:', file.type)

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      console.error('File too large:', file.size)
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'File size exceeds 10MB limit' 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      )
    }

    // Get user ID from authorization header
    const authHeader = req.headers.get('authorization')
    let userId = null
    
    if (authHeader) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)
        
        const token = authHeader.replace('Bearer ', '')
        const { data: { user }, error: authError } = await supabase.auth.getUser(token)
        
        if (!authError && user) {
          userId = user.id
          console.log('User authenticated:', userId)
        }
      } catch (authErr) {
        console.log('Auth processing error:', authErr)
      }
    }

    let extractedText = ''
    let analysisData = {}

    if (file.type === 'application/pdf') {
      console.log('Processing PDF with pdf-parse library...')
      
      try {
        // Convert file to buffer for pdf-parse
        const arrayBuffer = await file.arrayBuffer()
        const buffer = new Uint8Array(arrayBuffer)
        
        console.log('PDF buffer created, size:', buffer.length)
        
        // Extract text using pdf-parse
        const pdfData = await pdfParse(buffer)
        extractedText = pdfData.text
        
        console.log('PDF text extracted successfully!')
        console.log('Extracted text length:', extractedText.length)
        console.log('Text preview:', extractedText.slice(0, 500))
        
        // Clean up the extracted text
        if (extractedText) {
          extractedText = extractedText
            .replace(/\r\n/g, '\n')  // Normalize line endings
            .replace(/\r/g, '\n')    // Convert remaining \r to \n
            .replace(/\n{3,}/g, '\n\n')  // Replace multiple newlines with double newlines
            .replace(/\s+/g, ' ')    // Replace multiple spaces with single space
            .replace(/\t/g, ' ')     // Replace tabs with spaces
            .trim()

          console.log('Text cleaned, final length:', extractedText.length)

          // Extract structured data from the cleaned text
          console.log('Extracting structured tender information...')
          const structuredData = extractStructuredData(extractedText)

          // Create comprehensive analysis data
          analysisData = {
            structuredData: structuredData,
            extractionSummary: {
              hasTenderTitle: !!structuredData.tenderTitle,
              hasTenderNumber: !!structuredData.tenderNumber,
              hasOrganization: !!structuredData.issuingOrganization,
              hasDeadline: !!structuredData.submissionDeadline,
              hasFinancialInfo: !!(structuredData.estimatedValue || structuredData.emdAmount),
              hasTechnicalSpecs: structuredData.technicalSpecifications.length > 0,
              hasEligibilityCriteria: structuredData.eligibilityCriteria.length > 0,
              hasContactInfo: structuredData.contactDetails.length > 0
            },
            comparisonReadyData: {
              // Data formatted for easy comparison with company profile
              requiredCertifications: structuredData.requiredCertifications,
              experienceRequirements: structuredData.experienceRequirements,
              technicalCapabilities: structuredData.technicalSpecifications,
              financialRequirements: {
                estimatedValue: structuredData.estimatedValue,
                emdAmount: structuredData.emdAmount,
                performanceGuarantee: structuredData.performanceGuarantee
              },
              eligibilityChecklist: structuredData.eligibilityCriteria,
              companyRequirements: structuredData.companyRequirements,
              riskFactors: {
                penalties: structuredData.penaltyClauses,
                paymentTerms: structuredData.paymentTerms,
                specialConditions: structuredData.specialConditions
              }
            }
          }

          console.log('Structured data extraction complete!')
          console.log('Found tender title:', structuredData.tenderTitle ? 'Yes' : 'No')
          console.log('Found eligibility criteria:', structuredData.eligibilityCriteria.length)
          console.log('Found technical specs:', structuredData.technicalSpecifications.length)
        }
        
      } catch (pdfError) {
        console.error('PDF parsing error:', pdfError)
        
        return new Response(
          JSON.stringify({ 
            success: false,
            error: `PDF text extraction failed: ${pdfError.message}. Please ensure the PDF is readable and try again.`
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
          },
        )
      }
    } else {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Only PDF files are supported for text extraction.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      )
    }

    // Validate that we got readable text
    if (!extractedText || extractedText.length < 10) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Failed to extract readable text from PDF. The document may be image-based or corrupted.'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      )
    }

    const processingTime = Date.now() - startTime
    console.log('Final extracted text length:', extractedText.length)
    console.log('Processing time:', processingTime, 'ms')

    // Create extraction metadata
    const extractionMetadata = {
      fileType: file.type,
      fileName: file.name,
      fileSize: file.size,
      extractionMethod: 'pdf_parse_library',
      textLength: extractedText.length,
      extractedAt: new Date().toISOString(),
      processingTimeMs: processingTime,
      extractionQuality: extractedText.length > 5000 ? 'excellent' : extractedText.length > 1000 ? 'good' : extractedText.length > 200 ? 'fair' : 'poor',
      wordCount: extractedText.split(/\s+/).filter(word => word.length > 0).length,
      isExactExtraction: true
    }

    // Save extraction data to database if user is authenticated
    let extractionId = null
    if (userId) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)
        
        const { data: extractionRecord, error: extractionError } = await supabase
          .from('extractions')
          .insert({
            user_id: userId,
            file_name: file.name,
            file_size: file.size,
            file_type: file.type,
            extracted_text: extractedText,
            extraction_metadata: extractionMetadata,
            analysis_data: analysisData,
            extraction_quality: extractionMetadata.extractionQuality,
            processing_time_ms: processingTime
          })
          .select()
          .single()
        
        if (extractionError) {
          console.error('Error saving extraction:', extractionError)
        } else {
          extractionId = extractionRecord.id
          console.log('Extraction saved successfully with ID:', extractionId)
        }
      } catch (dbError) {
        console.error('Database save error:', dbError)
      }
    }

    console.log('=== ENHANCED PDF TEXT EXTRACTION COMPLETE ===')
    console.log('Raw text extracted and structured data parsed successfully')
    console.log('Final text sample:', extractedText.slice(0, 200))

    // Create a summary for easy understanding
    const extractionSummary = analysisData?.extractionSummary || {}
    const structuredData = analysisData?.structuredData || {}

    console.log('=== EXTRACTION SUMMARY ===')
    console.log('Tender Title Found:', extractionSummary.hasTenderTitle ? '✅' : '❌')
    console.log('Organization Found:', extractionSummary.hasOrganization ? '✅' : '❌')
    console.log('Deadline Found:', extractionSummary.hasDeadline ? '✅' : '❌')
    console.log('Financial Info Found:', extractionSummary.hasFinancialInfo ? '✅' : '❌')
    console.log('Technical Specs Found:', extractionSummary.hasTechnicalSpecs ? '✅' : '❌')
    console.log('Eligibility Criteria Found:', extractionSummary.hasEligibilityCriteria ? '✅' : '❌')

    return new Response(
      JSON.stringify({
        success: true,
        extractedText: extractedText,
        structuredData: structuredData,
        analysis: analysisData,
        extractionMetadata: extractionMetadata,
        extractionId: extractionId,
        processingTimeMs: processingTime,
        summary: {
          tenderTitle: structuredData.tenderTitle || 'Not found',
          organization: structuredData.issuingOrganization || 'Not found',
          deadline: structuredData.submissionDeadline || 'Not found',
          estimatedValue: structuredData.estimatedValue || 'Not specified',
          keyRequirements: [
            ...structuredData.eligibilityCriteria?.slice(0, 3) || [],
            ...structuredData.technicalSpecifications?.slice(0, 3) || []
          ],
          extractionQuality: extractionMetadata.extractionQuality,
          readyForComparison: !!(
            extractionSummary.hasTenderTitle &&
            (extractionSummary.hasEligibilityCriteria || extractionSummary.hasTechnicalSpecs)
          )
        },
        message: 'PDF text extracted and structured for company profile comparison'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error) {
    console.error('Error in extract-pdf-text function:', error)
    
    return new Response(
      JSON.stringify({ 
        success: false,
        error: `PDF processing failed: ${error.message}. Please ensure the PDF contains readable text and try uploading again.`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})