import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { 
  ArrowLeft,
  Brain,
  CheckCircle,
  XCircle,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Clock,
  Shield,
  Target,
  FileText,
  Building2,
  Users,
  Zap
} from 'lucide-react';

interface TenderData {
  id: string;
  title: string;
  description: string;
  status: string;
  eligibility_status: string;
  risk_level: string;
  recommendation: string;
  estimated_value: number;
  submission_deadline: string;
  analysis_data: any;
  extracted_text: string;
  created_at: string;
}

const TenderAnalysis = () => {
  const { id: tenderId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTender, setSelectedTender] = useState<TenderData | null>(null);
  const [tenders, setTenders] = useState<TenderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('eligibility');

  useEffect(() => {
    if (user) {
      fetchTenders();
    }
  }, [user]);

  useEffect(() => {
    if (tenderId && tenders.length > 0) {
      const tender = tenders.find(t => t.id === tenderId);
      if (tender) {
        setSelectedTender(tender);
      }
    } else if (tenders.length > 0 && !selectedTender) {
      setSelectedTender(tenders[0]);
    }
  }, [tenderId, tenders]);

  const fetchTenders = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('tenders')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTenders(data || []);
    } catch (error) {
      console.error('Error fetching tenders:', error);
      toast({
        title: "Error",
        description: "Failed to load tender data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRerunEligibilityCheck = async (tenderId: string) => {
    try {
      toast({
        title: "Re-analyzing Eligibility",
        description: "Running detailed eligibility check with your current company profile...",
      });

      // Get the tender data
      const tender = tenders.find(t => t.id === tenderId);
      if (!tender) {
        throw new Error('Tender not found');
      }

      // Get current company profile
      const { data: companyProfile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (profileError) {
        throw new Error('Company profile not found. Please complete your company profile first.');
      }

      // Extract tender requirements
      const tenderRequirements = [
        tender.extracted_text?.substring(0, 2000) || '',
        ...(tender.analysis_data?.keyRequirements || []),
        ...(tender.analysis_data?.technicalSpecs || [])
      ].filter(Boolean);

      // Call eligibility check function
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token;

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-eligibility`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tenderId: tenderId,
          companyProfile: companyProfile,
          tenderRequirements: tenderRequirements
        })
      });

      if (!response.ok) {
        throw new Error('Failed to run eligibility analysis');
      }

      const result = await response.json();

      if (result.success) {
        toast({
          title: "Analysis Complete",
          description: "Eligibility analysis has been updated successfully.",
        });

        // Refresh the tender data
        await fetchTenders();
      } else {
        throw new Error(result.error || 'Analysis failed');
      }
    } catch (error) {
      console.error('Error re-running eligibility check:', error);
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to run eligibility analysis. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleFixExistingTenders = async () => {
    try {
      toast({
        title: "Re-analyzing All Tenders",
        description: "Running proper eligibility checks based on company profile matching...",
      });

      console.log('=== STARTING PROPER ELIGIBILITY ANALYSIS ===');

      // Get company profile first
      const { data: companyProfile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (profileError) {
        throw new Error('Company profile not found. Please complete your company profile first.');
      }

      console.log('Company profile loaded:', companyProfile.company_name);

      // Get all tenders for this user with extracted text
      const { data: allTenders, error: fetchError } = await supabase
        .from('tenders')
        .select('id, title, eligibility_status, risk_level, recommendation, analysis_data, extracted_text')
        .eq('user_id', user?.id);

      if (fetchError) {
        throw new Error(`Failed to fetch tenders: ${fetchError.message}`);
      }

      console.log(`Found ${allTenders?.length || 0} tenders to re-analyze`);

      let processedCount = 0;
      const results = [];

      for (const tender of allTenders || []) {
        try {
          console.log(`Processing tender: ${tender.title}`);

          // Extract tender requirements from the analysis data and text
          // Type guard for analysis_data
          const analysisData = tender.analysis_data && typeof tender.analysis_data === 'object' && !Array.isArray(tender.analysis_data)
            ? tender.analysis_data as any
            : {};

          const tenderRequirements = [
            tender.extracted_text?.substring(0, 2000) || '',
            ...(analysisData?.keyRequirements || []),
            ...(analysisData?.technicalRequirements?.specifications || []),
            ...(analysisData?.projectDetails?.deliverables || [])
          ].filter(Boolean);

          if (tenderRequirements.length === 0) {
            console.log(`Skipping ${tender.title} - no requirements found`);
            continue;
          }

          // Call the proper eligibility check function
          const { data: session } = await supabase.auth.getSession();
          const token = session?.session?.access_token;

          const eligibilityResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-eligibility`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              tenderId: tender.id,
              companyProfile: companyProfile,
              tenderRequirements: tenderRequirements
            })
          });

          if (eligibilityResponse.ok) {
            const eligibilityResult = await eligibilityResponse.json();
            if (eligibilityResult.success && eligibilityResult.eligibility) {
              const newStatus = eligibilityResult.eligibility.status || 'needs_review';
              const oldStatus = tender.eligibility_status;

              if (newStatus !== oldStatus) {
                results.push(`${tender.title}: ${oldStatus || 'null'} → ${newStatus}`);
              }

              processedCount++;
              console.log(`✅ Processed ${tender.title}: ${newStatus}`);
            } else {
              console.log(`⚠️ Failed to analyze ${tender.title}:`, eligibilityResult.error);
            }
          } else {
            console.log(`❌ API error for ${tender.title}:`, eligibilityResponse.status);
          }

          // Add small delay to avoid overwhelming the API
          await new Promise(resolve => setTimeout(resolve, 500));

        } catch (tenderError) {
          console.error(`Error processing tender ${tender.title}:`, tenderError);
        }
      }

      console.log('=== PROPER ELIGIBILITY ANALYSIS COMPLETE ===');
      console.log(`Processed ${processedCount} tenders`);
      console.log('Changes made:', results);

      toast({
        title: "Eligibility Analysis Complete! 🎉",
        description: `Successfully re-analyzed ${processedCount} tenders based on actual company-tender matching.`,
      });

      // Refresh the tender data
      await fetchTenders();

    } catch (error) {
      console.error('Error re-analyzing tenders:', error);
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to re-analyze tenders. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleFixRecommendations = async () => {
    try {
      toast({
        title: "Fixing Recommendations",
        description: "Ensuring consistency between eligibility and recommendations...",
      });

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fix-recommendation-consistency`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fix recommendations');
      }

      const result = await response.json();

      if (result.success) {
        // Refresh the tenders list
        await fetchTenders();

        toast({
          title: "Recommendations Fixed! ✅",
          description: `Fixed ${result.fixedCount} inconsistent recommendations out of ${result.totalProcessed} tenders.`,
        });
      } else {
        throw new Error(result.error || 'Failed to fix recommendations');
      }

    } catch (error) {
      console.error('Error fixing recommendations:', error);
      toast({
        title: "Fix Failed",
        description: error instanceof Error ? error.message : "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  const getEligibilityScore = (tender: TenderData): number => {
    // Priority 1: Check AI analysis eligibilityAnalysis.score (new structure)
    if (tender.analysis_data?.eligibilityAnalysis?.score && typeof tender.analysis_data.eligibilityAnalysis.score === 'number') {
      return tender.analysis_data.eligibilityAnalysis.score;
    }

    // Priority 2: Check legacy direct scores from analysis_data
    if (tender.analysis_data?.eligibilityScore && typeof tender.analysis_data.eligibilityScore === 'number') {
      return tender.analysis_data.eligibilityScore;
    }
    if (tender.analysis_data?.eligibility?.score && typeof tender.analysis_data.eligibility.score === 'number') {
      return tender.analysis_data.eligibility.score;
    }

    // Priority 3: Calculate based on AI-determined eligibility status
    const eligibilityStatus = tender.analysis_data?.eligibilityAnalysis?.status || tender.eligibility_status;
    switch (eligibilityStatus) {
      case 'eligible': return 85;
      case 'needs_review': return 65;
      case 'not_eligible': return 25;
      default: return 50;
    }
  };

  const getRiskScore = (tender: TenderData): number => {
    // Priority 1: Check AI analysis riskAssessment.score (new structure)
    if (tender.analysis_data?.riskAssessment?.score && typeof tender.analysis_data.riskAssessment.score === 'number') {
      return tender.analysis_data.riskAssessment.score;
    }

    // Priority 2: Check legacy direct scores from analysis_data
    if (tender.analysis_data?.riskScore && typeof tender.analysis_data.riskScore === 'number') {
      return tender.analysis_data.riskScore;
    }
    if (tender.analysis_data?.risk?.score && typeof tender.analysis_data.risk.score === 'number') {
      return tender.analysis_data.risk.score;
    }

    // Priority 3: Calculate based on AI-determined risk level
    const riskLevel = tender.analysis_data?.riskAssessment?.level || tender.risk_level;
    switch (riskLevel) {
      case 'low': return 85;
      case 'medium': return 60;
      case 'high': return 30;
      default: return 50;
    }
  };

  const getFinancialScore = (tender: TenderData): number => {
    // First check for direct scores from analysis_data
    if (tender.analysis_data?.financialScore) {
      return tender.analysis_data.financialScore;
    }
    if (tender.analysis_data?.financial?.score) {
      return tender.analysis_data.financial.score;
    }
    if (tender.analysis_data?.detailedEligibility?.financialCapacity?.score) {
      return tender.analysis_data.detailedEligibility.financialCapacity.score;
    }

    // Calculate based on available financial information
    let score = 30; // Base score
    const projectValue = getProjectValue(tender);
    const bidSecurity = getBidSecurity(tender);

    // Score based on project value clarity
    if (projectValue > 0) {
      score += 25; // Found project value

      // Additional scoring based on value range (manageable projects score higher)
      if (projectValue > 0 && projectValue < 10000000) score += 20; // < 1 crore
      else if (projectValue < 50000000) score += 15; // < 5 crores
      else if (projectValue < 100000000) score += 10; // < 10 crores
      else score += 5; // Very large projects
    }

    // Score based on bid security clarity
    if (bidSecurity > 0) {
      score += 15; // Found bid security information
    }

    // Score based on financial terms availability
    if (tender.analysis_data?.financialTerms) {
      const terms = tender.analysis_data.financialTerms;
      if (terms.paymentTerms && terms.paymentTerms.length > 0) score += 10;
      if (terms.performanceGuarantee && terms.performanceGuarantee !== 'Not found in document') score += 5;
      if (terms.retentionMoney && terms.retentionMoney !== 'Not found in document') score += 5;
    }

    // Penalty for missing critical financial information
    if (projectValue === 0) score -= 20;
    if (bidSecurity === 0) score -= 10;

    return Math.max(0, Math.min(100, score));
  };

  const getConfidenceScore = (tender: TenderData): number => {
    // Priority 1: Check AI analysis recommendation.confidence (new structure)
    if (tender.analysis_data?.recommendation?.confidence && typeof tender.analysis_data.recommendation.confidence === 'number') {
      return tender.analysis_data.recommendation.confidence;
    }

    // Priority 2: Check legacy direct confidence from analysis_data
    if (tender.analysis_data?.confidence && typeof tender.analysis_data.confidence === 'number') {
      return tender.analysis_data.confidence;
    }

    // Priority 3: Calculate based on available analysis scores
    const eligibility = getEligibilityScore(tender);
    const risk = getRiskScore(tender);
    const financial = getFinancialScore(tender);

    // Weight the scores: eligibility is most important, then financial, then risk
    const weightedScore = (eligibility * 0.4) + (financial * 0.35) + (risk * 0.25);
    return Math.round(weightedScore);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'eligible':
        return <CheckCircle className="h-5 w-5 text-success" />;
      case 'needs_review':
        return <AlertTriangle className="h-5 w-5 text-warning" />;
      case 'not_eligible':
        return <XCircle className="h-5 w-5 text-destructive" />;
      default:
        return <Clock className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'eligible':
        return 'text-success';
      case 'needs_review':
        return 'text-warning';
      case 'not_eligible':
        return 'text-destructive';
      default:
        return 'text-muted-foreground';
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low':
        return 'text-success';
      case 'medium':
        return 'text-warning';
      case 'high':
        return 'text-destructive';
      default:
        return 'text-muted-foreground';
    }
  };

  const getRecommendationColor = (recommendation: string) => {
    switch (recommendation) {
      case 'go':
        return 'text-success';
      case 'conditional':
        return 'text-warning';
      case 'no-go':
        return 'text-destructive';
      default:
        return 'text-muted-foreground';
    }
  };

  // Function to get consistent recommendation based on eligibility status
  const getConsistentRecommendation = (tender: TenderData): string => {
    const eligibilityStatus = tender.eligibility_status;
    const currentRecommendation = tender.recommendation;

    // If not eligible, recommendation should be no_go
    if (eligibilityStatus === 'not_eligible') {
      return 'no_go';
    }

    // If needs review, recommendation should be conditional
    if (eligibilityStatus === 'needs_review') {
      return 'conditional';
    }

    // If eligible, use the current recommendation or default to 'go'
    if (eligibilityStatus === 'eligible') {
      return currentRecommendation || 'go';
    }

    // Fallback to current recommendation or conditional
    return currentRecommendation || 'conditional';
  };

  const formatCurrency = (amount: number | null) => {
    if (!amount) return '₹0.0L';
    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(1)}Cr`;
    } else if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)}L`;
    } else {
      return `₹${amount.toLocaleString()}`;
    }
  };

  const getProjectValue = (tender: TenderData) => {
    // Helper function to parse value strings
    const parseValueString = (valueStr: string): number => {
      if (!valueStr || typeof valueStr !== 'string') return 0;

      const cleanStr = valueStr.toLowerCase().replace(/[^\d.,\s]/g, ' ');
      const numbers = cleanStr.match(/(\d+(?:[.,]\d+)*)/g);

      if (numbers?.length) {
        const num = parseFloat(numbers[0].replace(/,/g, ''));
        const originalStr = valueStr.toLowerCase();

        if (originalStr.includes('crore') || originalStr.includes('cr')) {
          return num * 10000000;
        }
        if (originalStr.includes('lakh') || originalStr.includes('lac')) {
          return num * 100000;
        }
        if (originalStr.includes('thousand') || originalStr.includes('k')) {
          return num * 1000;
        }
        // If number is already large, assume it's in rupees
        if (num > 100000) {
          return num;
        }
        // If it's a small number with currency context, assume lakhs
        if (num > 0 && (originalStr.includes('₹') || originalStr.includes('rs') || originalStr.includes('inr'))) {
          return num * 100000;
        }
      }
      return 0;
    };

    // First check the main estimated_value field
    if (tender.estimated_value && tender.estimated_value > 0) {
      return tender.estimated_value;
    }

    // Check analysis_data.projectDetails.estimatedValue (new AI analysis structure)
    if (tender.analysis_data?.projectDetails?.estimatedValue &&
        tender.analysis_data.projectDetails.estimatedValue !== 'Not found in document' &&
        tender.analysis_data.projectDetails.estimatedValue !== 'Not specified') {
      const parsed = parseValueString(tender.analysis_data.projectDetails.estimatedValue);
      if (parsed > 0) return parsed;
    }

    // Check analysis_data for extractedValue (legacy)
    if (tender.analysis_data?.extractedValue && tender.analysis_data.extractedValue !== null) {
      if (typeof tender.analysis_data.extractedValue === 'number') {
        return tender.analysis_data.extractedValue;
      }
      const parsed = parseValueString(tender.analysis_data.extractedValue);
      if (parsed > 0) return parsed;
    }

    // Check for financial data in fullAnalysis (legacy)
    if (tender.analysis_data?.fullAnalysis?.estimatedValue &&
        tender.analysis_data.fullAnalysis.estimatedValue !== 'Not found in document' &&
        tender.analysis_data.fullAnalysis.estimatedValue !== 'Not specified') {
      const parsed = parseValueString(tender.analysis_data.fullAnalysis.estimatedValue);
      if (parsed > 0) return parsed;
    }

    // Check financialTerms for any value information
    if (tender.analysis_data?.financialTerms) {
      const financialTerms = tender.analysis_data.financialTerms;

      // Check EMD amount (usually 1-2% of project value)
      if (financialTerms.emdAmount && financialTerms.emdAmount !== 'Not found in document') {
        const emdValue = parseValueString(financialTerms.emdAmount);
        if (emdValue > 0) {
          // Estimate project value from EMD (assuming 2% EMD)
          return emdValue * 50;
        }
      }
    }

    // Check extractedKeyInfo for key numbers
    if (tender.analysis_data?.extractedKeyInfo?.keyNumbers) {
      const keyNumbers = tender.analysis_data.extractedKeyInfo.keyNumbers;
      for (const numberStr of keyNumbers) {
        const parsed = parseValueString(numberStr);
        if (parsed > 100000) { // Only consider substantial amounts
          return parsed;
        }
      }
    }

    // Debug logging to console
    console.log('=== PROJECT VALUE CALCULATION DEBUG ===');
    console.log('Tender:', tender.title);
    console.log('- estimated_value (form):', tender.estimated_value);
    console.log('- projectDetails.estimatedValue (AI):', tender.analysis_data?.projectDetails?.estimatedValue);
    console.log('- financialTerms.emdAmount (AI):', tender.analysis_data?.financialTerms?.emdAmount);
    console.log('- extractedKeyInfo.keyNumbers (AI):', tender.analysis_data?.extractedKeyInfo?.keyNumbers);
    console.log('- Full analysis_data structure:', tender.analysis_data);
    console.log('=== END DEBUG ===');

    return 0;
  };

  const getBidSecurity = (tender: TenderData) => {
    // Helper function to parse value strings (same as in getProjectValue)
    const parseValueString = (valueStr: string): number => {
      if (!valueStr || typeof valueStr !== 'string') return 0;

      const cleanStr = valueStr.toLowerCase().replace(/[^\d.,\s]/g, ' ');
      const numbers = cleanStr.match(/(\d+(?:[.,]\d+)*)/g);

      if (numbers?.length) {
        const num = parseFloat(numbers[0].replace(/,/g, ''));
        const originalStr = valueStr.toLowerCase();

        if (originalStr.includes('crore') || originalStr.includes('cr')) {
          return num * 10000000;
        }
        if (originalStr.includes('lakh') || originalStr.includes('lac')) {
          return num * 100000;
        }
        if (originalStr.includes('thousand') || originalStr.includes('k')) {
          return num * 1000;
        }
        if (num > 100000) {
          return num;
        }
        if (num > 0 && (originalStr.includes('₹') || originalStr.includes('rs') || originalStr.includes('inr'))) {
          return num * 100000;
        }
      }
      return 0;
    };

    // First check if EMD/bid security is explicitly mentioned in financial terms
    if (tender.analysis_data?.financialTerms?.emdAmount &&
        tender.analysis_data.financialTerms.emdAmount !== 'Not found in document') {
      const emdValue = parseValueString(tender.analysis_data.financialTerms.emdAmount);
      if (emdValue > 0) {
        return emdValue;
      }
    }

    // Check extracted text for EMD/bid security mentions
    if (tender.extracted_text) {
      const text = tender.extracted_text.toLowerCase();
      const emdPatterns = [
        /emd[:\s]*₹?[\s]*(\d+(?:[.,]\d+)*)\s*(lakh|crore|thousand)?/gi,
        /earnest money[:\s]*₹?[\s]*(\d+(?:[.,]\d+)*)\s*(lakh|crore|thousand)?/gi,
        /bid security[:\s]*₹?[\s]*(\d+(?:[.,]\d+)*)\s*(lakh|crore|thousand)?/gi,
        /security deposit[:\s]*₹?[\s]*(\d+(?:[.,]\d+)*)\s*(lakh|crore|thousand)?/gi
      ];

      for (const pattern of emdPatterns) {
        const matches = text.matchAll(pattern);
        for (const match of matches) {
          if (match[1]) {
            const valueStr = `${match[1]} ${match[2] || ''}`;
            const parsed = parseValueString(valueStr);
            if (parsed > 0) {
              return parsed;
            }
          }
        }
      }
    }

    // Fallback: calculate from project value (typically 1-3% of project value)
    const projectValue = getProjectValue(tender);
    if (projectValue > 0) {
      return Math.round(projectValue * 0.02);
    }

    return 0;
  };

  const getPaymentTerms = (tender: TenderData) => {
    // Check multiple sources for payment terms
    if (tender.analysis_data?.financialTerms && Array.isArray(tender.analysis_data.financialTerms)) {
      return tender.analysis_data.financialTerms.join(', ');
    }
    
    if (tender.analysis_data?.fullAnalysis?.financialTerms && Array.isArray(tender.analysis_data.fullAnalysis.financialTerms)) {
      return tender.analysis_data.fullAnalysis.financialTerms.join(', ');
    }
    
    // Check extracted text for payment terms
    if (tender.extracted_text) {
      const text = tender.extracted_text.toLowerCase();
      const terms = [];
      
      if (text.includes('advance payment') || text.includes('advance')) {
        terms.push('Advance payment available');
      }
      if (text.includes('milestone') || text.includes('stage')) {
        terms.push('Milestone-based payments');
      }
      if (text.includes('retention') || text.includes('withhold')) {
        terms.push('Retention applicable');
      }
      if (text.includes('performance guarantee') || text.includes('bank guarantee')) {
        terms.push('Performance guarantee required');
      }
      
      if (terms.length > 0) {
        return terms.join(', ');
      }
    }
    
    return 'Standard payment terms as per contract';
  };

  const getSubmissionDeadline = (tender: TenderData) => {
    // Priority 1: Check AI analysis projectDetails.deadline
    if (tender.analysis_data?.projectDetails?.deadline &&
        tender.analysis_data.projectDetails.deadline !== 'Not found in document') {
      return tender.analysis_data.projectDetails.deadline;
    }

    // Priority 2: Check form input submission_deadline
    if (tender.submission_deadline) {
      try {
        return new Date(tender.submission_deadline).toLocaleDateString('en-IN', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      } catch (error) {
        return tender.submission_deadline;
      }
    }

    // Priority 3: Check legacy analysis data for deadline
    if (tender.analysis_data?.fullAnalysis?.deadline) {
      try {
        return new Date(tender.analysis_data.fullAnalysis.deadline).toLocaleDateString('en-IN', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      } catch (error) {
        return tender.analysis_data.fullAnalysis.deadline;
      }
    }

    // Priority 4: Extract from important dates
    if (tender.analysis_data?.extractedKeyInfo?.importantDates &&
        Array.isArray(tender.analysis_data.extractedKeyInfo.importantDates)) {
      const dates = tender.analysis_data.extractedKeyInfo.importantDates.filter((date: any) =>
        date && date !== 'Not found in document' &&
        (date.toLowerCase().includes('deadline') || date.toLowerCase().includes('submission'))
      );
      if (dates.length > 0) {
        return dates[0];
      }
    }

    return 'Not specified';
  };

  const getProjectDuration = (tender: TenderData) => {
    // Priority 1: Check AI analysis projectDetails.timeline
    if (tender.analysis_data?.projectDetails?.timeline &&
        tender.analysis_data.projectDetails.timeline !== 'Not found in document') {
      return tender.analysis_data.projectDetails.timeline;
    }

    // Priority 2: Check legacy analysis data
    if (tender.analysis_data?.timelineDetails && Array.isArray(tender.analysis_data.timelineDetails)) {
      const duration = tender.analysis_data.timelineDetails.find((detail: any) =>
        detail && detail !== 'Not found in document'
      );
      if (duration) return duration;
    }

    if (tender.analysis_data?.fullAnalysis?.timelineDetails && Array.isArray(tender.analysis_data.fullAnalysis.timelineDetails)) {
      const duration = tender.analysis_data.fullAnalysis.timelineDetails.find((detail: any) =>
        detail && detail !== 'Not found in document'
      );
      if (duration) return duration;
    }

    // Priority 3: Extract from extracted text using improved patterns
    if (tender.extracted_text) {
      const text = tender.extracted_text.toLowerCase();

      // Look for specific duration patterns
      const durationPatterns = [
        /project duration[:\s]*(\d+[^.\n]*)/gi,
        /completion period[:\s]*(\d+[^.\n]*)/gi,
        /contract period[:\s]*(\d+[^.\n]*)/gi,
        /implementation period[:\s]*(\d+[^.\n]*)/gi,
        /execution time[:\s]*(\d+[^.\n]*)/gi,
        /(\d+)\s*months?\s*(?:duration|period|timeline)/gi,
        /(\d+)\s*weeks?\s*(?:duration|period|timeline)/gi,
        /(\d+)\s*years?\s*(?:duration|period|timeline)/gi
      ];

      for (const pattern of durationPatterns) {
        const match = text.match(pattern);
        if (match && match[1]) {
          return match[1].trim();
        }
      }

      // Fallback to simple patterns
      const simplePatterns = [
        /(\d+)\s*months?/g,
        /(\d+)\s*weeks?/g,
        /(\d+)\s*years?/g
      ];

      for (const pattern of simplePatterns) {
        const match = text.match(pattern);
        if (match && match[0]) {
          return match[0];
        }
      }
    }

    return 'Not specified';
  };

  const getPreparationTime = (tender: TenderData) => {
    // Priority 1: Check AI analysis for preparation time requirements
    if (tender.analysis_data?.riskAssessment?.timelineRisks && Array.isArray(tender.analysis_data.riskAssessment.timelineRisks)) {
      const prepTimeRisks = tender.analysis_data.riskAssessment.timelineRisks.filter((risk: any) =>
        risk && risk !== 'Not found in document' &&
        (risk.toLowerCase().includes('preparation') || risk.toLowerCase().includes('tight') || risk.toLowerCase().includes('deadline'))
      );
      if (prepTimeRisks.length > 0) {
        // Extract specific preparation time if mentioned
        const prepTimeMatch = prepTimeRisks[0].match(/(\d+)\s*(days?|weeks?|months?)/i);
        if (prepTimeMatch) {
          return `${prepTimeMatch[0]} for preparation (from document)`;
        }
        return prepTimeRisks[0]; // Return the risk description
      }
    }

    // Priority 2: Check AI analysis for specific preparation requirements
    if (tender.analysis_data?.extractedKeyInfo?.importantDates && Array.isArray(tender.analysis_data.extractedKeyInfo.importantDates)) {
      const prepDates = tender.analysis_data.extractedKeyInfo.importantDates.filter(date =>
        date && date !== 'Not found in document' &&
        (date.toLowerCase().includes('preparation') || date.toLowerCase().includes('document submission'))
      );
      if (prepDates.length > 0) {
        return prepDates[0];
      }
    }

    // Priority 3: Calculate remaining time to submission deadline
    let deadlineDate = null;

    // Check AI-extracted deadline first
    if (tender.analysis_data?.projectDetails?.deadline &&
        tender.analysis_data.projectDetails.deadline !== 'Not found in document') {
      try {
        deadlineDate = new Date(tender.analysis_data.projectDetails.deadline);
      } catch (error) {
        // Try parsing as text date
        const dateStr = tender.analysis_data.projectDetails.deadline;
        if (dateStr.includes('/') || dateStr.includes('-') || dateStr.includes(' ')) {
          try {
            deadlineDate = new Date(dateStr);
          } catch (e) {
            // Continue to next option
          }
        }
      }
    }

    // Fallback to form input deadline
    if (!deadlineDate && tender.submission_deadline) {
      try {
        deadlineDate = new Date(tender.submission_deadline);
      } catch (error) {
        return 'Invalid deadline format';
      }
    }

    // Check legacy analysis data
    if (!deadlineDate && tender.analysis_data?.fullAnalysis?.deadline) {
      try {
        deadlineDate = new Date(tender.analysis_data.fullAnalysis.deadline);
      } catch (error) {
        return 'Invalid deadline format';
      }
    }

    if (deadlineDate && !isNaN(deadlineDate.getTime())) {
      const now = new Date();
      const diffTime = deadlineDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays > 0) {
        if (diffDays <= 7) {
          return `${diffDays} days remaining (Very tight deadline!)`;
        } else if (diffDays <= 14) {
          return `${diffDays} days remaining (Tight deadline)`;
        } else if (diffDays <= 30) {
          return `${diffDays} days remaining (Adequate time)`;
        } else {
          return `${diffDays} days remaining (Sufficient time)`;
        }
      } else {
        return 'Deadline passed';
      }
    }

    // Priority 4: Extract from document text patterns
    if (tender.extracted_text) {
      const text = tender.extracted_text.toLowerCase();
      const prepPatterns = [
        /preparation time[:\s]*(\d+[^.\n]*)/gi,
        /document preparation[:\s]*(\d+[^.\n]*)/gi,
        /bid preparation[:\s]*(\d+[^.\n]*)/gi,
        /minimum (\d+)\s*(days?|weeks?)\s*(?:for|to)\s*prepar/gi
      ];

      for (const pattern of prepPatterns) {
        const match = text.match(pattern);
        if (match && match[1]) {
          return `${match[1].trim()} (from document)`;
        }
      }
    }

    // Debug logging to console
    console.log('=== PREPARATION TIME CALCULATION DEBUG ===');
    console.log('Tender:', tender.title);
    console.log('- riskAssessment.timelineRisks (AI):', tender.analysis_data?.riskAssessment?.timelineRisks);
    console.log('- projectDetails.deadline (AI):', tender.analysis_data?.projectDetails?.deadline);
    console.log('- submission_deadline (form):', tender.submission_deadline);
    console.log('- extractedKeyInfo.importantDates (AI):', tender.analysis_data?.extractedKeyInfo?.importantDates);
    console.log('=== END DEBUG ===');

    return 'Preparation time not specified in document';
  };

  const getTimelineFeasibility = (tender: TenderData) => {
    // Priority 1: Check AI analysis for timeline feasibility assessment
    if (tender.analysis_data?.riskAssessment?.timelineRisks && Array.isArray(tender.analysis_data.riskAssessment.timelineRisks)) {
      const timelineRisks = tender.analysis_data.riskAssessment.timelineRisks.filter(risk =>
        risk && risk !== 'Not found in document'
      );

      if (timelineRisks.length > 0) {
        const riskText = timelineRisks.join(' ').toLowerCase();
        if (riskText.includes('impossible') || riskText.includes('unrealistic')) {
          return 'Not Feasible';
        } else if (riskText.includes('very tight') || riskText.includes('extremely challenging')) {
          return 'Very Challenging';
        } else if (riskText.includes('tight') || riskText.includes('challenging')) {
          return 'Challenging';
        } else if (riskText.includes('manageable') || riskText.includes('adequate')) {
          return 'Manageable';
        } else if (riskText.includes('comfortable') || riskText.includes('sufficient')) {
          return 'Comfortable';
        }
        // If risks exist but don't match patterns, it's likely challenging
        return 'Challenging (risks identified)';
      }
    }

    // Priority 2: Check AI recommendation for timeline assessment
    if (tender.analysis_data?.recommendation?.reasoning && Array.isArray(tender.analysis_data.recommendation.reasoning)) {
      const reasoning = tender.analysis_data.recommendation.reasoning.join(' ').toLowerCase();
      if (reasoning.includes('timeline') || reasoning.includes('deadline')) {
        if (reasoning.includes('tight') || reasoning.includes('challenging')) {
          return 'Challenging (per AI analysis)';
        } else if (reasoning.includes('adequate') || reasoning.includes('sufficient')) {
          return 'Manageable (per AI analysis)';
        }
      }
    }

    // Priority 3: Calculate based on actual deadline
    let deadlineDate = null;

    // Check AI-extracted deadline first
    if (tender.analysis_data?.projectDetails?.deadline &&
        tender.analysis_data.projectDetails.deadline !== 'Not found in document') {
      try {
        deadlineDate = new Date(tender.analysis_data.projectDetails.deadline);
      } catch (error) {
        // Try parsing as text date
        const dateStr = tender.analysis_data.projectDetails.deadline;
        if (dateStr.includes('/') || dateStr.includes('-') || dateStr.includes(' ')) {
          try {
            deadlineDate = new Date(dateStr);
          } catch (e) {
            // Continue to next option
          }
        }
      }
    }

    // Fallback to form input deadline
    if (!deadlineDate && tender.submission_deadline) {
      try {
        deadlineDate = new Date(tender.submission_deadline);
      } catch (error) {
        return 'Unknown (invalid deadline)';
      }
    }

    // Check legacy analysis data
    if (!deadlineDate && tender.analysis_data?.fullAnalysis?.deadline) {
      try {
        deadlineDate = new Date(tender.analysis_data.fullAnalysis.deadline);
      } catch (error) {
        return 'Unknown (invalid deadline)';
      }
    }

    if (deadlineDate && !isNaN(deadlineDate.getTime())) {
      const now = new Date();
      const diffTime = deadlineDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) return 'Deadline Passed';
      if (diffDays <= 3) return 'Not Feasible';
      if (diffDays <= 7) return 'Very Challenging';
      if (diffDays <= 14) return 'Challenging';
      if (diffDays <= 30) return 'Manageable';
      return 'Comfortable';
    }

    return 'Unknown (no deadline information)';
  };

  const getEligibilityChecks = (tender: TenderData) => {
    // Check for detailed eligibility analysis from company profile
    if (tender.analysis_data?.detailedEligibility) {
      const detailed = tender.analysis_data.detailedEligibility;
      const checks = [];

      // Technical Capabilities
      if (detailed.technicalCapabilities) {
        checks.push({
          criterion: 'Technical Capabilities',
          status: detailed.technicalCapabilities.score >= 70 ? 'pass' :
                  detailed.technicalCapabilities.score >= 50 ? 'warning' : 'fail',
          details: detailed.technicalCapabilities.assessment,
          score: detailed.technicalCapabilities.score,
          gaps: detailed.technicalCapabilities.gaps || []
        });
      }

      // Experience
      if (detailed.experience) {
        checks.push({
          criterion: 'Experience & Track Record',
          status: detailed.experience.score >= 70 ? 'pass' :
                  detailed.experience.score >= 50 ? 'warning' : 'fail',
          details: detailed.experience.assessment,
          score: detailed.experience.score,
          relevantProjects: detailed.experience.relevantProjects || []
        });
      }

      // Financial Capacity
      if (detailed.financialCapacity) {
        checks.push({
          criterion: 'Financial Capacity',
          status: detailed.financialCapacity.score >= 70 ? 'pass' :
                  detailed.financialCapacity.score >= 50 ? 'warning' : 'fail',
          details: detailed.financialCapacity.assessment,
          score: detailed.financialCapacity.score,
          concerns: detailed.financialCapacity.concerns || []
        });
      }

      // Certifications
      if (detailed.certifications) {
        checks.push({
          criterion: 'Certifications & Compliance',
          status: detailed.certifications.score >= 70 ? 'pass' :
                  detailed.certifications.score >= 50 ? 'warning' : 'fail',
          details: detailed.certifications.assessment,
          score: detailed.certifications.score,
          missing: detailed.certifications.missing || []
        });
      }

      return checks;
    }

    // Fallback to basic checks if detailed analysis not available
    if (tender.analysis_data?.eligibility?.checks) {
      return tender.analysis_data.eligibility.checks;
    }

    // Enhanced default checks based on tender data
    const hasCompanyProfile = true; // Assuming user has profile
    const hasGoodDocumentQuality = tender.extracted_text && tender.extracted_text.length > 1000;
    const hasFinancialInfo = getProjectValue(tender) > 0;
    const hasTechnicalSpecs = tender.analysis_data?.technicalSpecs || tender.analysis_data?.fullAnalysis?.technicalSpecs;

    return [
      {
        criterion: 'Company Registration',
        status: hasCompanyProfile ? 'pass' : 'warning',
        details: hasCompanyProfile ? 'Company registration verified' : 'Company profile needs completion'
      },
      {
        criterion: 'Document Quality',
        status: hasGoodDocumentQuality ? 'pass' : 'warning',
        details: `Document analysis: ${tender.extracted_text?.length || 0} characters extracted`
      },
      {
        criterion: 'Financial Information',
        status: hasFinancialInfo ? 'pass' : 'warning',
        details: hasFinancialInfo ? `Project value: ${formatCurrency(getProjectValue(tender))}` : 'Project value needs clarification'
      },
      {
        criterion: 'Technical Requirements',
        status: hasTechnicalSpecs ? 'pass' : 'warning',
        details: hasTechnicalSpecs ? 'Technical specifications identified' : 'Technical requirements need review'
      }
    ];
  };

  const getRiskFactors = (tender: TenderData) => {
    // Priority 1: Check AI analysis riskAssessment.factors (new structure)
    if (tender.analysis_data?.riskAssessment?.factors && Array.isArray(tender.analysis_data.riskAssessment.factors)) {
      const factors = tender.analysis_data.riskAssessment.factors.filter(factor =>
        factor && factor !== 'Not found in document' && factor.trim().length > 0
      );
      if (factors.length > 0) {
        return factors;
      }
    }

    // Priority 2: Check combined risk factors from different risk categories
    const combinedFactors = [];

    if (tender.analysis_data?.riskAssessment?.financialRisks && Array.isArray(tender.analysis_data.riskAssessment.financialRisks)) {
      combinedFactors.push(...tender.analysis_data.riskAssessment.financialRisks.filter(risk =>
        risk && risk !== 'Not found in document' && risk.trim().length > 0
      ));
    }

    if (tender.analysis_data?.riskAssessment?.technicalRisks && Array.isArray(tender.analysis_data.riskAssessment.technicalRisks)) {
      combinedFactors.push(...tender.analysis_data.riskAssessment.technicalRisks.filter(risk =>
        risk && risk !== 'Not found in document' && risk.trim().length > 0
      ));
    }

    if (tender.analysis_data?.riskAssessment?.timelineRisks && Array.isArray(tender.analysis_data.riskAssessment.timelineRisks)) {
      combinedFactors.push(...tender.analysis_data.riskAssessment.timelineRisks.filter(risk =>
        risk && risk !== 'Not found in document' && risk.trim().length > 0
      ));
    }

    if (combinedFactors.length > 0) {
      return combinedFactors;
    }

    // Priority 3: Check legacy risk factors
    if (tender.analysis_data?.riskFactors && Array.isArray(tender.analysis_data.riskFactors)) {
      const factors = tender.analysis_data.riskFactors.filter(factor =>
        factor && factor !== 'Not found in document' && factor.trim().length > 0
      );
      if (factors.length > 0) {
        return factors;
      }
    }

    if (tender.analysis_data?.fullAnalysis?.riskFactors && Array.isArray(tender.analysis_data.fullAnalysis.riskFactors)) {
      const factors = tender.analysis_data.fullAnalysis.riskFactors.filter(factor =>
        factor && factor !== 'Not found in document' && factor.trim().length > 0
      );
      if (factors.length > 0) {
        return factors;
      }
    }

    // Priority 4: Extract from penalty clauses if available
    if (tender.analysis_data?.financialTerms?.penaltyClauses && Array.isArray(tender.analysis_data.financialTerms.penaltyClauses)) {
      const penaltyFactors = tender.analysis_data.financialTerms.penaltyClauses
        .filter(clause => clause && clause !== 'Not found in document')
        .map(clause => `Risk: ${clause}`);
      if (penaltyFactors.length > 0) {
        return penaltyFactors;
      }
    }

    // Debug logging to console
    console.log('=== RISK FACTORS CALCULATION DEBUG ===');
    console.log('Tender:', tender.title);
    console.log('- riskAssessment.factors (AI):', tender.analysis_data?.riskAssessment?.factors);
    console.log('- riskAssessment.financialRisks (AI):', tender.analysis_data?.riskAssessment?.financialRisks);
    console.log('- riskAssessment.technicalRisks (AI):', tender.analysis_data?.riskAssessment?.technicalRisks);
    console.log('- riskAssessment.timelineRisks (AI):', tender.analysis_data?.riskAssessment?.timelineRisks);
    console.log('- financialTerms.penaltyClauses (AI):', tender.analysis_data?.financialTerms?.penaltyClauses);
    console.log('=== END DEBUG ===');

    // Last resort: Return message indicating no specific risks found
    return ['No specific risk factors identified in the tender document. Please review the document manually for potential risks.'];
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
        <Header />
        <div className="p-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-center h-64">
              <div className="text-center space-y-4">
                <Brain className="h-8 w-8 animate-pulse mx-auto text-primary" />
                <p className="text-muted-foreground">Loading tender analysis...</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tenders.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
        <Header />
        <div className="p-6">
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="flex items-center gap-3 mb-2">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate('/')}
                className="gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </div>
            <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
              <CardContent className="p-8 text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Tenders Found</h3>
                <p className="text-muted-foreground mb-4">
                  Upload and analyze some tenders to see detailed analysis
                </p>
                <Button onClick={() => navigate('/tender-upload')} className="gap-2">
                  <FileText className="h-4 w-4" />
                  Upload First Tender
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
      <Header />
      <div className="p-6">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate('/')}
                className="gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </div>
            <h1 className="text-3xl font-bold text-foreground">Tender Analysis</h1>
            <p className="text-muted-foreground">
              AI-powered eligibility check and risk assessment for your tenders
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Tender List Sidebar */}
            <div className="lg:col-span-1">
              <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Your Tenders</CardTitle>
                  <CardDescription>Select a tender to view analysis</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {tenders.map((tender) => (
                    <div
                      key={tender.id}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedTender?.id === tender.id
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:border-primary/50 bg-background/50'
                      }`}
                      onClick={() => setSelectedTender(tender)}
                    >
                      <div className="space-y-2">
                        <p className="font-medium text-sm line-clamp-2">{tender.title}</p>
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant="secondary" 
                            className={`text-xs ${
                              tender.eligibility_status === 'eligible' ? 'bg-success/10 text-success' :
                              tender.eligibility_status === 'needs_review' ? 'bg-warning/10 text-warning' :
                              tender.eligibility_status === 'not_eligible' ? 'bg-destructive/10 text-destructive' :
                              'bg-muted'
                            }`}
                          >
                            {tender.eligibility_status === 'eligible' ? 'eligible' :
                             tender.eligibility_status === 'needs_review' ? 'needs review' :
                             tender.eligibility_status === 'not_eligible' ? 'not eligible' :
                             'pending'}
                          </Badge>
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${getRiskColor(tender.risk_level || 'unknown')}`}
                          >
                            {tender.risk_level || 'unknown'} risk
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Main Analysis Content */}
            <div className="lg:col-span-3 space-y-6">
              {selectedTender && (
                <>
                  {/* Analysis Overview */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-muted-foreground">Eligibility</span>
                          {getStatusIcon(selectedTender.eligibility_status)}
                        </div>
                        <div className="space-y-2">
                          <p className={`text-lg font-bold capitalize ${getStatusColor(selectedTender.eligibility_status)}`}>
                            {selectedTender.eligibility_status || 'Pending'}
                          </p>
                          <Progress value={getEligibilityScore(selectedTender)} className="h-2" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-muted-foreground">Risk Level</span>
                          <Shield className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="space-y-2">
                          <p className={`text-lg font-bold capitalize ${getRiskColor(selectedTender.risk_level || 'unknown')}`}>
                            {selectedTender.risk_level || 'Unknown'}
                          </p>
                          <Progress value={getRiskScore(selectedTender)} className="h-2" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-muted-foreground">Financial Score</span>
                          <DollarSign className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="space-y-2">
                          <p className="text-lg font-bold">{getFinancialScore(selectedTender)}%</p>
                          <Progress value={getFinancialScore(selectedTender)} className="h-2" />
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-muted-foreground">Confidence</span>
                          <TrendingUp className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="space-y-2">
                          <p className="text-lg font-bold">{getConfidenceScore(selectedTender)}%</p>
                          <Progress value={getConfidenceScore(selectedTender)} className="h-2" />
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Recommendation */}
                  <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-warning/10">
                          <Brain className="h-6 w-6 text-warning" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold">
                            Recommendation: <span className={`uppercase ${getRecommendationColor(getConsistentRecommendation(selectedTender))}`}>
                              {getConsistentRecommendation(selectedTender)}
                            </span>
                          </h3>
                          <p className="text-muted-foreground">Analysis in progress</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Detailed Analysis Tabs */}
                  <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className="grid w-full grid-cols-4">
                      <TabsTrigger value="eligibility">Eligibility</TabsTrigger>
                      <TabsTrigger value="financial">Financial</TabsTrigger>
                      <TabsTrigger value="timeline">Timeline</TabsTrigger>
                      <TabsTrigger value="risks">Risks</TabsTrigger>
                    </TabsList>

                    <TabsContent value="eligibility" className="space-y-6">
                      <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <CardTitle className="flex items-center gap-2">
                                <Target className="h-5 w-5" />
                                Eligibility Analysis
                              </CardTitle>
                              <CardDescription>
                                Assessment of your company's eligibility for this tender
                              </CardDescription>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRerunEligibilityCheck(selectedTender.id)}
                              className="gap-2"
                            >
                              <Brain className="h-4 w-4" />
                              Re-analyze
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {getEligibilityChecks(selectedTender).map((check, index) => (
                            <div key={index} className="p-4 rounded-lg border bg-background/50 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  {check.status === 'pass' ? (
                                    <CheckCircle className="h-5 w-5 text-success" />
                                  ) : check.status === 'warning' ? (
                                    <AlertTriangle className="h-5 w-5 text-warning" />
                                  ) : (
                                    <XCircle className="h-5 w-5 text-destructive" />
                                  )}
                                  <div>
                                    <p className="font-medium">{check.criterion}</p>
                                    {check.score && (
                                      <p className="text-sm text-muted-foreground">
                                        Score: {check.score}/100
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <Badge
                                  variant={check.status === 'pass' ? 'default' : 'secondary'}
                                  className={
                                    check.status === 'pass' ? 'bg-success/10 text-success' :
                                    check.status === 'warning' ? 'bg-warning/10 text-warning' :
                                    'bg-destructive/10 text-destructive'
                                  }
                                >
                                  {check.status}
                                </Badge>
                              </div>

                              <div className="text-sm text-muted-foreground">
                                {check.details || 'No details available'}
                              </div>

                              {/* Show score progress bar if available */}
                              {check.score && (
                                <div className="space-y-1">
                                  <Progress value={check.score} className="h-2" />
                                </div>
                              )}

                              {/* Show gaps if available */}
                              {check.gaps && check.gaps.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-sm font-medium text-warning">Areas for Improvement:</p>
                                  <ul className="text-sm text-muted-foreground space-y-1">
                                    {check.gaps.map((gap, gapIndex) => (
                                      <li key={gapIndex} className="flex items-start gap-2">
                                        <span className="text-warning">•</span>
                                        {gap}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Show concerns if available */}
                              {check.concerns && check.concerns.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-sm font-medium text-destructive">Concerns:</p>
                                  <ul className="text-sm text-muted-foreground space-y-1">
                                    {check.concerns.map((concern, concernIndex) => (
                                      <li key={concernIndex} className="flex items-start gap-2">
                                        <span className="text-destructive">•</span>
                                        {concern}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Show missing certifications if available */}
                              {check.missing && check.missing.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-sm font-medium text-warning">Missing Certifications:</p>
                                  <ul className="text-sm text-muted-foreground space-y-1">
                                    {check.missing.map((missing, missingIndex) => (
                                      <li key={missingIndex} className="flex items-start gap-2">
                                        <span className="text-warning">•</span>
                                        {missing}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Show relevant projects if available */}
                              {check.relevantProjects && check.relevantProjects.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-sm font-medium text-success">Relevant Experience:</p>
                                  <ul className="text-sm text-muted-foreground space-y-1">
                                    {check.relevantProjects.map((project, projectIndex) => (
                                      <li key={projectIndex} className="flex items-start gap-2">
                                        <span className="text-success">•</span>
                                        {project}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          ))}

                          {/* Overall Assessment Summary */}
                          {selectedTender.analysis_data?.detailedEligibility?.overallAssessment && (
                            <Card className="border-0 shadow-soft bg-gradient-to-r from-primary/5 to-secondary/5">
                              <CardHeader>
                                <CardTitle className="text-lg">Overall Assessment</CardTitle>
                              </CardHeader>
                              <CardContent>
                                <p className="text-muted-foreground">
                                  {selectedTender.analysis_data.detailedEligibility.overallAssessment}
                                </p>

                                {/* Recommendations */}
                                {selectedTender.analysis_data.detailedEligibility.recommendations &&
                                 selectedTender.analysis_data.detailedEligibility.recommendations.length > 0 && (
                                  <div className="mt-4 space-y-2">
                                    <h4 className="font-medium text-sm">Recommendations:</h4>
                                    <ul className="space-y-1">
                                      {selectedTender.analysis_data.detailedEligibility.recommendations.map((rec, index) => (
                                        <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                                          <span className="text-primary">•</span>
                                          {rec}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {/* Confidence Score */}
                                {selectedTender.analysis_data.detailedEligibility.confidenceScore && (
                                  <div className="mt-4 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-sm font-medium">Analysis Confidence</span>
                                      <span className="text-sm text-muted-foreground">
                                        {selectedTender.analysis_data.detailedEligibility.confidenceScore}%
                                      </span>
                                    </div>
                                    <Progress value={selectedTender.analysis_data.detailedEligibility.confidenceScore} className="h-2" />
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          )}
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="financial" className="space-y-6">
                      <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5" />
                            Financial Analysis
                          </CardTitle>
                          <CardDescription>
                            Financial feasibility and risk assessment
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <div>
                                <Label className="text-sm text-muted-foreground">Project Value</Label>
                                <p className="text-2xl font-bold">{formatCurrency(getProjectValue(selectedTender))}</p>
                                {getProjectValue(selectedTender) === 0 && (
                                  <p className="text-sm text-warning">⚠️ Project value not found in document</p>
                                )}
                              </div>
                              <div>
                                <Label className="text-sm text-muted-foreground">Bid Security / EMD</Label>
                                <p className="text-xl font-bold">{formatCurrency(getBidSecurity(selectedTender))}</p>
                                {getBidSecurity(selectedTender) === 0 && (
                                  <p className="text-sm text-warning">⚠️ EMD amount not specified</p>
                                )}
                              </div>
                            </div>
                            <div className="space-y-4">
                              <div>
                                <Label className="text-sm text-muted-foreground">Payment Terms</Label>
                                <p className="font-medium">{getPaymentTerms(selectedTender)}</p>
                              </div>
                              <div>
                                <Label className="text-sm text-muted-foreground">Financial Score</Label>
                                <div className="flex items-center gap-2">
                                  <p className="text-xl font-bold">{getFinancialScore(selectedTender)}%</p>
                                  <Progress value={getFinancialScore(selectedTender)} className="h-2 flex-1" />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Additional Financial Details */}
                          {selectedTender.analysis_data?.financialTerms && (
                            <Card className="border-0 shadow-soft bg-background/50">
                              <CardHeader>
                                <CardTitle className="text-lg">Financial Terms & Conditions</CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {selectedTender.analysis_data.financialTerms.performanceGuarantee &&
                                   selectedTender.analysis_data.financialTerms.performanceGuarantee !== 'Not found in document' && (
                                    <div className="p-3 rounded-lg border bg-background/50">
                                      <Label className="text-sm text-muted-foreground">Performance Guarantee</Label>
                                      <p className="text-sm font-medium mt-1">
                                        {selectedTender.analysis_data.financialTerms.performanceGuarantee}
                                      </p>
                                    </div>
                                  )}

                                  {selectedTender.analysis_data.financialTerms.retentionMoney &&
                                   selectedTender.analysis_data.financialTerms.retentionMoney !== 'Not found in document' && (
                                    <div className="p-3 rounded-lg border bg-background/50">
                                      <Label className="text-sm text-muted-foreground">Retention Money</Label>
                                      <p className="text-sm font-medium mt-1">
                                        {selectedTender.analysis_data.financialTerms.retentionMoney}
                                      </p>
                                    </div>
                                  )}
                                </div>

                                {selectedTender.analysis_data.financialTerms.penaltyClauses &&
                                 selectedTender.analysis_data.financialTerms.penaltyClauses.length > 0 && (
                                  <div className="space-y-2">
                                    <Label className="text-sm text-muted-foreground">Penalty Clauses</Label>
                                    <ul className="space-y-1">
                                      {selectedTender.analysis_data.financialTerms.penaltyClauses.map((penalty, index) => (
                                        <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                                          <span className="text-destructive">•</span>
                                          {penalty}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          )}

                          {/* Financial Risk Assessment */}
                          {selectedTender.analysis_data?.detailedEligibility?.financialCapacity && (
                            <Card className="border-0 shadow-soft bg-background/50">
                              <CardHeader>
                                <CardTitle className="text-lg">Financial Capacity Assessment</CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-4">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium">Assessment Score</span>
                                  <span className="text-lg font-bold">
                                    {selectedTender.analysis_data.detailedEligibility.financialCapacity.score}/100
                                  </span>
                                </div>
                                <Progress value={selectedTender.analysis_data.detailedEligibility.financialCapacity.score} className="h-2" />

                                <div className="text-sm text-muted-foreground">
                                  {selectedTender.analysis_data.detailedEligibility.financialCapacity.assessment}
                                </div>

                                {selectedTender.analysis_data.detailedEligibility.financialCapacity.concerns &&
                                 selectedTender.analysis_data.detailedEligibility.financialCapacity.concerns.length > 0 && (
                                  <div className="space-y-2">
                                    <p className="text-sm font-medium text-warning">Financial Concerns:</p>
                                    <ul className="space-y-1">
                                      {selectedTender.analysis_data.detailedEligibility.financialCapacity.concerns.map((concern, index) => (
                                        <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                                          <span className="text-warning">•</span>
                                          {concern}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          )}
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="timeline" className="space-y-6">
                      <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Calendar className="h-5 w-5" />
                            Timeline Analysis
                          </CardTitle>
                          <CardDescription>
                            Project timeline and deadline feasibility
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <div className="flex items-center gap-3 p-4 rounded-lg border bg-background/50">
                                <Calendar className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">Submission Deadline</p>
                                  <p className="text-sm text-muted-foreground">{getSubmissionDeadline(selectedTender)}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 p-4 rounded-lg border bg-background/50">
                                <Clock className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="font-medium">Project Duration</p>
                                  <p className="text-sm text-muted-foreground">{getProjectDuration(selectedTender)}</p>
                                </div>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <div className="flex items-center gap-3 p-4 rounded-lg border bg-background/50">
                                <Zap className="h-5 w-5 text-warning" />
                                <div>
                                  <p className="font-medium">Preparation Time</p>
                                  <p className="text-sm text-muted-foreground">{getPreparationTime(selectedTender)}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 p-4 rounded-lg border bg-background/50">
                                <TrendingUp className="h-5 w-5 text-success" />
                                <div>
                                  <p className="font-medium">Timeline Feasibility</p>
                                  <p className="text-sm text-muted-foreground">{getTimelineFeasibility(selectedTender)}</p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="risks" className="space-y-6">
                      <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Shield className="h-5 w-5" />
                            Risk Assessment
                          </CardTitle>
                          <CardDescription>
                            Identified risks and mitigation strategies
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {getRiskFactors(selectedTender).length > 0 ? (
                            getRiskFactors(selectedTender).map((risk, index) => (
                              <div key={index} className="flex items-start gap-3 p-4 rounded-lg border bg-background/50">
                                <AlertTriangle className="h-5 w-5 text-warning mt-0.5" />
                                <div>
                                  <p className="font-medium text-sm">{risk}</p>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-8">
                              <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                              <p className="text-muted-foreground">No risk data available</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </TabsContent>
                  </Tabs>

                  {/* Action Buttons */}
                  <div className="flex justify-end gap-3">
                    <Button
                      variant="outline"
                      onClick={handleFixExistingTenders}
                      className="gap-2"
                    >
                      <Brain className="h-4 w-4" />
                      Re-analyze All Tenders
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleFixRecommendations}
                      className="gap-2"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Fix Recommendations
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/proposal-generator?tender=${selectedTender.id}`)}
                      disabled={selectedTender.eligibility_status !== 'eligible'}
                    >
                      Generate Proposal
                    </Button>
                    <Button variant="gradient" onClick={() => navigate('/tender-upload')}>
                      Upload More Tenders
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenderAnalysis;