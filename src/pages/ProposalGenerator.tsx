import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  Brain, 
  FileText, 
  Users, 
  Calendar,
  DollarSign,
  Target,
  CheckCircle,
  Edit,
  Download,
  Send,
  RefreshCw,
  Sparkles,
  ArrowLeft
} from 'lucide-react';

interface TenderData {
  id: string;
  title: string;
  description: string;
  estimated_value: number;
  submission_deadline: string;
  analysis_data: any;
  extracted_text?: string;
  risk_level?: string;
}

interface CompanyProfile {
  company_name: string;
  registration_number: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone: string;
  email: string;
  website: string;
  description: string;
  established_year: string;
  employee_count: string;
  annual_revenue?: string;
  certifications: string[];
  capabilities: string[];
  tech_stack: string[];
  financial_limits: {
    max_project_value: string;
    max_bid_security: string;
    credit_terms_limit: string;
  };
  risk_preferences: {
    max_penalty_percentage: string;
    min_advance_payment: string;
    preferred_industries: string[];
  };
}

interface ProposalSection {
  id: string;
  title: string;
  content: string;
  status: 'draft' | 'generated' | 'reviewed';
  wordCount: number;
}

interface ProposalData {
  id?: string;
  title: string;
  executiveSummary: string;
  sections: ProposalSection[];
  teamComposition: {
    projectManager: string;
    techLead: string;
    developers: number;
    designers: number;
    qaEngineers: number;
  };
  timeline: {
    totalDuration: string;
    phases: Array<{
      name: string;
      duration: string;
      deliverables: string[];
    }>;
  };
  pricing: {
    totalCost: number;
    breakdown: Array<{
      category: string;
      amount: number;
      description: string;
    }>;
  };
}

const ProposalGenerator = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const tenderId = searchParams.get('tender');
  const proposalId = searchParams.get('proposal');
  const [tender, setTender] = useState<TenderData | null>(null);
  const [proposal, setProposal] = useState<ProposalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [currentSection, setCurrentSection] = useState('overview');

  useEffect(() => {
    if (tenderId || proposalId) {
      fetchTenderAndProposal();
    }
  }, [tenderId, proposalId, user]);

  const fetchTenderAndProposal = async () => {
    try {
      setLoading(true);
      
      // Handle editing existing proposal
      if (proposalId && !tenderId) {
        console.log('Loading existing proposal with ID:', proposalId);
        
        const { data: proposalData, error: proposalError } = await supabase
          .from('proposals')
          .select('*')
          .eq('id', proposalId)
          .eq('user_id', user?.id)
          .single();

        if (proposalError) throw proposalError;
        
        if (!proposalData) {
          toast({
            title: "Proposal Not Found",
            description: "The selected proposal could not be found.",
            variant: "destructive",
          });
          navigate('/');
          return;
        }

        // Load the proposal content
        try {
          const parsedProposal = JSON.parse(proposalData.content || '{}');
          setProposal(parsedProposal);
          
          // If proposal has tender_id, also load tender data
          if (proposalData.tender_id) {
            const { data: tenderData } = await supabase
              .from('tenders')
              .select('*')
              .eq('id', proposalData.tender_id)
              .eq('user_id', user?.id)
              .single();
            
            if (tenderData) {
              setTender(tenderData);
            }
          }
          
          return; // Exit early for proposal editing
        } catch (parseError) {
          console.error('Error parsing proposal content:', parseError);
          toast({
            title: "Error",
            description: "Failed to load proposal content.",
            variant: "destructive",
          });
          navigate('/');
          return;
        }
      }
      
      if (!tenderId && !proposalId) {
        console.log('No tender ID provided in URL');
        toast({
          title: "No Tender Selected",
          description: "Please select a tender to generate a proposal for.",
          variant: "destructive",
        });
        navigate('/');
        return;
      }
      
      console.log('Fetching tender with ID:', tenderId);
      
      // Fetch tender data
      const { data: tenderData, error: tenderError } = await supabase
        .from('tenders')
        .select('*')
        .eq('id', tenderId)
        .eq('user_id', user?.id)
        .single();

      if (tenderError) throw tenderError;
      
      if (!tenderData) {
        console.log('No tender data found for ID:', tenderId);
        toast({
          title: "Tender Not Found",
          description: "The selected tender could not be found.",
          variant: "destructive",
        });
        navigate('/');
        return;
      }
      
      console.log('Tender data loaded:', tenderData);
      setTender(tenderData);

      // Check if proposal already exists
      // Only check for existing proposals if we're not editing a specific proposal
      if (!proposalId) {
        const { data: proposalData, error: proposalError } = await supabase
          .from('proposals')
          .select('*')
          .eq('tender_id', tenderId)
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (proposalError && proposalError.code !== 'PGRST116') {
          throw proposalError;
        }

        if (proposalData) {
          console.log('Existing proposal found:', proposalData);
          // Load existing proposal
          try {
            const parsedProposal = JSON.parse(proposalData.content || '{}');
            setProposal(parsedProposal);
          } catch (parseError) {
            console.error('Error parsing existing proposal:', parseError);
            // Generate new proposal if parsing fails
            await generateProposal(tenderData);
          }
        } else {
          console.log('No existing proposal found, generating new one');
          // Generate new proposal
          await generateProposal(tenderData);
        }
      } else {
        console.log('Editing mode - proposal loaded from proposalId');
        // Generate new proposal
      }

    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error",
        description: `Failed to load tender data: ${error.message}`,
        variant: "destructive",
      });
      // Don't navigate away immediately, let user see the error
    } finally {
      setLoading(false);
    }
  };

  const generateProposal = async (tenderData: TenderData) => {
    try {
      setGenerating(true);

      console.log('Generating proposal for tender:', tenderData);

      // Show immediate feedback
      toast({
        title: "Generating Proposal",
        description: "Harry AI is creating your proposal...",
      });

      // Fetch company profile for AI generation
      const { data: companyProfileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (profileError) {
        throw new Error('Company profile not found. Please complete your company profile first.');
      }

      // Cast to our CompanyProfile interface (with safe defaults)
      const profileData = companyProfileData as any;
      const companyProfile: CompanyProfile = {
        company_name: profileData.company_name || 'Your Company',
        registration_number: profileData.registration_number || '',
        address: profileData.address || '',
        city: profileData.city || '',
        state: profileData.state || '',
        postal_code: profileData.postal_code || '',
        country: profileData.country || 'India',
        phone: profileData.phone || '',
        email: profileData.email || '',
        website: profileData.website || '',
        description: profileData.description || '',
        established_year: profileData.established_year || '2020',
        employee_count: profileData.employee_count || '10',
        annual_revenue: profileData.annual_revenue || '',
        certifications: profileData.certifications || [],
        capabilities: profileData.capabilities || [],
        tech_stack: profileData.tech_stack || [],
        financial_limits: profileData.financial_limits || {
          max_project_value: '10000000',
          max_bid_security: '1000000',
          credit_terms_limit: '500000'
        },
        risk_preferences: profileData.risk_preferences || {
          max_penalty_percentage: '10',
          min_advance_payment: '20',
          preferred_industries: []
        }
      };

      // Call the AI proposal generation function
      const { data: proposalResponse, error: functionError } = await supabase.functions
        .invoke('generate-proposal', {
          body: {
            tenderId: tenderData.id,
            companyProfile: companyProfile
          }
        });

      if (functionError) {
        throw new Error(`AI generation failed: ${functionError.message}`);
      }

      if (!proposalResponse || !proposalResponse.success) {
        throw new Error('Failed to generate proposal content');
      }

      const aiProposal = proposalResponse.proposal;

      // Generate dynamic fallbacks based on tender and company data
      const generateDynamicTeamComposition = () => {
        const analysisData = tenderData.analysis_data || {};
        const projectComplexity = analysisData.riskAssessment?.score || 50;
        const techRequirements = analysisData.technicalRequirements?.specifications || [];
        const companySize = parseInt(companyProfile.employee_count) || 50;

        // Calculate team size based on project complexity and company capacity
        const baseTeamSize = Math.max(2, Math.min(8, Math.floor(companySize / 10)));
        const complexityMultiplier = projectComplexity > 70 ? 1.5 : projectComplexity > 40 ? 1.2 : 1.0;

        return {
          projectManager: `${companyProfile.company_name} Project Manager (${companyProfile.established_year ? new Date().getFullYear() - parseInt(companyProfile.established_year) : 5}+ years experience)`,
          techLead: `Senior Technical Lead specializing in ${techRequirements.slice(0, 2).join(', ') || 'modern technologies'}`,
          developers: Math.ceil(baseTeamSize * complexityMultiplier),
          designers: techRequirements.some(req => req.toLowerCase().includes('ui') || req.toLowerCase().includes('design')) ? Math.max(1, Math.floor(baseTeamSize / 3)) : 1,
          qaEngineers: Math.max(1, Math.floor(baseTeamSize / 2))
        };
      };

      // Convert AI response to our ProposalData format
      const dynamicProposal: ProposalData = {
        title: aiProposal.overview?.title || `${companyProfile.company_name} - Proposal for ${tenderData.title}`,
        executiveSummary: aiProposal.overview?.executiveSummary || `${companyProfile.company_name} is pleased to submit our comprehensive proposal for "${tenderData.title}". With ${companyProfile.established_year ? new Date().getFullYear() - parseInt(companyProfile.established_year) : 'extensive'} years of experience and proven expertise in ${companyProfile.capabilities?.slice(0, 3).join(', ') || 'technology solutions'}, we are uniquely positioned to deliver exceptional results for your organization.`,
        sections: aiProposal.contentSections?.map((section: any, index: number) => ({
          id: (index + 1).toString(),
          title: section.title || `${['Project Understanding', 'Technical Approach', 'Implementation Strategy', 'Quality Assurance'][index] || `Section ${index + 1}`}`,
          content: section.content || `This section will detail our approach to ${tenderData.title} based on ${companyProfile.company_name}'s expertise in ${companyProfile.capabilities?.slice(0, 2).join(' and ') || 'delivering quality solutions'}.`,
          status: 'generated' as const,
          wordCount: section.content ? section.content.split(' ').length : 150
        })) || [],

        teamComposition: aiProposal.teamComposition || generateDynamicTeamComposition(),

        timeline: aiProposal.timeline || (() => {
          const analysisData = tenderData.analysis_data || {};
          const projectDeliverables = analysisData.projectDetails?.deliverables || [];
          const submissionDeadline = tenderData.submission_deadline;
          const riskLevel = tenderData.risk_level || 'medium';

          // Calculate timeline based on project complexity and deadline
          let totalWeeks = 20;
          if (submissionDeadline) {
            const deadlineDate = new Date(submissionDeadline);
            const now = new Date();
            const availableWeeks = Math.floor((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 7));
            if (availableWeeks > 0 && availableWeeks < 30) {
              totalWeeks = Math.max(12, availableWeeks - 2); // Leave buffer for proposal preparation
            }
          }

          // Adjust timeline based on risk level
          const riskMultiplier = riskLevel === 'high' ? 1.3 : riskLevel === 'low' ? 0.8 : 1.0;
          totalWeeks = Math.ceil(totalWeeks * riskMultiplier);

          // Generate dynamic phases based on deliverables
          const phases = [];
          const analysisWeeks = Math.max(2, Math.ceil(totalWeeks * 0.15));
          const developmentWeeks = Math.ceil(totalWeeks * 0.6);
          const testingWeeks = Math.max(2, Math.ceil(totalWeeks * 0.15));
          const deploymentWeeks = Math.max(1, totalWeeks - analysisWeeks - developmentWeeks - testingWeeks);

          phases.push({
            name: 'Requirements Analysis & Planning',
            duration: `${analysisWeeks} weeks`,
            deliverables: [
              'Detailed Requirements Analysis',
              `${companyProfile.company_name} Project Plan`,
              ...(projectDeliverables.filter(d => d.toLowerCase().includes('requirement') || d.toLowerCase().includes('design')).slice(0, 2))
            ].filter(Boolean)
          });

          phases.push({
            name: 'Development & Implementation',
            duration: `${developmentWeeks} weeks`,
            deliverables: [
              'Core System Development',
              `Integration with ${companyProfile.tech_stack?.slice(0, 2).join(' and ') || 'existing systems'}`,
              ...(projectDeliverables.filter(d => !d.toLowerCase().includes('requirement') && !d.toLowerCase().includes('test')).slice(0, 3))
            ].filter(Boolean)
          });

          phases.push({
            name: 'Testing & Quality Assurance',
            duration: `${testingWeeks} weeks`,
            deliverables: [
              'Comprehensive Testing Suite',
              'User Acceptance Testing',
              ...(projectDeliverables.filter(d => d.toLowerCase().includes('test') || d.toLowerCase().includes('quality')).slice(0, 2))
            ].filter(Boolean)
          });

          phases.push({
            name: 'Deployment & Go-Live',
            duration: `${deploymentWeeks} weeks`,
            deliverables: [
              'Production Deployment',
              `${companyProfile.company_name} Training & Support`,
              'Project Handover Documentation'
            ]
          });

          return {
            totalDuration: `${totalWeeks} weeks`,
            phases
          };
        })(),

        pricing: aiProposal.pricing || (() => {
          const analysisData = tenderData.analysis_data || {};
          const projectComplexity = analysisData.riskAssessment?.score || 50;
          const techRequirements = analysisData.technicalRequirements?.specifications || [];
          const deliverables = analysisData.projectDetails?.deliverables || [];

          // Calculate base cost from tender estimated value or company financial limits
          const tenderValue = tenderData.estimated_value || 0;
          const maxProjectValue = parseInt(companyProfile.financial_limits.max_project_value) || 10000000;
          const baseCost = tenderValue > 0 ? tenderValue : Math.min(maxProjectValue * 0.8, 8000000);

          // Adjust pricing based on project complexity and requirements
          const complexityMultiplier = projectComplexity > 70 ? 1.2 : projectComplexity > 40 ? 1.1 : 1.0;
          const totalCost = Math.floor(baseCost * complexityMultiplier);

          // Generate dynamic pricing breakdown based on actual requirements
          const breakdown = [];

          // Development team cost (varies based on tech requirements)
          const hasComplexTech = techRequirements.some((req: any) =>
            req.toLowerCase().includes('ai') ||
            req.toLowerCase().includes('machine learning') ||
            req.toLowerCase().includes('blockchain')
          );
          const devPercentage = hasComplexTech ? 0.50 : 0.45;
          breakdown.push({
            category: `${companyProfile.company_name} Development Team`,
            amount: Math.floor(totalCost * devPercentage),
            description: `Specialized team with expertise in ${companyProfile.tech_stack.slice(0, 3).join(', ') || 'modern technologies'}`
          });

          // Project management (varies based on project size)
          const pmPercentage = totalCost > 5000000 ? 0.18 : 0.15;
          breakdown.push({
            category: 'Project Management & Leadership',
            amount: Math.floor(totalCost * pmPercentage),
            description: `${companyProfile.company_name} certified project managers with ${companyProfile.established_year ? new Date().getFullYear() - parseInt(companyProfile.established_year) : 5}+ years experience`
          });

          // Infrastructure (varies based on deliverables)
          const hasCloudReq = deliverables.some((d: any) =>
            d.toLowerCase().includes('cloud') ||
            d.toLowerCase().includes('hosting') ||
            d.toLowerCase().includes('deployment')
          );
          const infraPercentage = hasCloudReq ? 0.20 : 0.15;
          breakdown.push({
            category: 'Infrastructure & Technology',
            amount: Math.floor(totalCost * infraPercentage),
            description: `${hasCloudReq ? 'Cloud infrastructure, ' : ''}development tools, testing environments, security measures`
          });

          // Training and support (based on company capabilities)
          const hasTrainingCapability = companyProfile.capabilities.some((cap: string) =>
            cap.toLowerCase().includes('training') ||
            cap.toLowerCase().includes('support')
          );
          const supportPercentage = hasTrainingCapability ? 0.12 : 0.10;
          breakdown.push({
            category: 'Training & Support Services',
            amount: Math.floor(totalCost * supportPercentage),
            description: `Comprehensive user training, documentation, and ${companyProfile.company_name} support services`
          });

          // Quality assurance (based on risk level)
          const riskLevel = tenderData.risk_level || 'medium';
          const qaPercentage = riskLevel === 'high' ? 0.08 : 0.05;
          breakdown.push({
            category: 'Quality Assurance & Testing',
            amount: Math.floor(totalCost * qaPercentage),
            description: `${riskLevel === 'high' ? 'Enhanced ' : ''}quality assurance, testing protocols, and compliance verification`
          });

          // Ensure total adds up correctly
          const calculatedTotal = breakdown.reduce((sum, item) => sum + item.amount, 0);
          if (calculatedTotal !== totalCost) {
            const difference = totalCost - calculatedTotal;
            breakdown[0].amount += difference; // Adjust the largest category
          }

          return {
            totalCost,
            breakdown
          };
        })()
      };

      setProposal(dynamicProposal);

      // Save to database
      const { error } = await supabase
        .from('proposals')
        .upsert({
          tender_id: tenderId,
          user_id: user?.id,
          title: dynamicProposal.title,
          content: JSON.stringify(dynamicProposal),
          status: 'draft',
          version: 1,
          estimated_cost: dynamicProposal.pricing.totalCost,
          delivery_timeline: dynamicProposal.timeline.totalDuration,
          team_composition: dynamicProposal.teamComposition,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      toast({
        title: "Proposal Generated",
        description: "Your proposal has been successfully generated and saved.",
      });

    } catch (error) {
      console.error('Error generating proposal:', error);
      toast({
        title: "Generation Failed",
        description: `Failed to generate proposal: ${error.message}`,
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitProposal = async () => {
    if (!proposal || !tender) {
      toast({
        title: "Error",
        description: "No proposal data available to submit.",
        variant: "destructive",
      });
      return;
    }

    try {
      // First save the proposal
      await saveProposal();

      // Update proposal status to submitted
      const { error } = await supabase
        .from('proposals')
        .update({ 
          status: 'submitted',
          updated_at: new Date().toISOString()
        })
        .eq('tender_id', tender.id)
        .eq('user_id', user?.id);

      if (error) throw error;

      toast({
        title: "Proposal Submitted",
        description: `Your proposal for "${tender.title}" has been submitted successfully.`,
      });

      // Navigate back to dashboard after successful submission
      navigate('/');

    } catch (error) {
      console.error('Error submitting proposal:', error);
      toast({
        title: "Submission Failed",
        description: "Failed to submit proposal. Please try again.",
        variant: "destructive",
      });
    }
  };

  const regenerateSection = async (sectionId: string) => {
    if (!proposal || !tender) return;

    try {
      // Mark section as being regenerated
      const updatedSections = proposal.sections.map(section =>
        section.id === sectionId
          ? { ...section, status: 'draft' as const }
          : section
      );

      setProposal({ ...proposal, sections: updatedSections });

      toast({
        title: "Regenerating Section",
        description: "AI is creating fresh content for this section...",
      });

      // Fetch company profile for AI regeneration
      const { data: companyProfileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (profileError) {
        throw new Error('Company profile not found');
      }

      // Cast to our CompanyProfile interface
      const profileData = companyProfileData as any;
      const companyProfile: CompanyProfile = {
        company_name: profileData.company_name || 'Your Company',
        registration_number: profileData.registration_number || '',
        address: profileData.address || '',
        city: profileData.city || '',
        state: profileData.state || '',
        postal_code: profileData.postal_code || '',
        country: profileData.country || 'India',
        phone: profileData.phone || '',
        email: profileData.email || '',
        website: profileData.website || '',
        description: profileData.description || '',
        established_year: profileData.established_year || '2020',
        employee_count: profileData.employee_count || '10',
        annual_revenue: profileData.annual_revenue || '',
        certifications: profileData.certifications || [],
        capabilities: profileData.capabilities || [],
        tech_stack: profileData.tech_stack || [],
        financial_limits: profileData.financial_limits || {
          max_project_value: '10000000',
          max_bid_security: '1000000',
          credit_terms_limit: '500000'
        },
        risk_preferences: profileData.risk_preferences || {
          max_penalty_percentage: '10',
          min_advance_payment: '20',
          preferred_industries: []
        }
      };

      // Call the AI proposal generation function to regenerate the specific section
      const { data: proposalResponse, error: functionError } = await supabase.functions
        .invoke('generate-proposal', {
          body: {
            tenderId: tender.id,
            companyProfile: companyProfile,
            regenerateSection: sectionId
          }
        });

      if (functionError) {
        throw new Error(`AI regeneration failed: ${functionError.message}`);
      }

      if (!proposalResponse || !proposalResponse.success) {
        throw new Error('Failed to regenerate section content');
      }

      const aiProposal = proposalResponse.proposal;
      const regeneratedSection = aiProposal.contentSections?.[parseInt(sectionId) - 1];

      if (regeneratedSection) {
        const finalSections = proposal.sections.map(section =>
          section.id === sectionId
            ? {
                ...section,
                status: 'generated' as const,
                content: regeneratedSection.content || section.content,
                wordCount: regeneratedSection.content ? regeneratedSection.content.split(' ').length : section.wordCount
              }
            : section
        );

        setProposal({ ...proposal, sections: finalSections });

        toast({
          title: "Section Regenerated",
          description: "The section has been updated with fresh AI insights",
        });
      } else {
        throw new Error('No regenerated content received');
      }

    } catch (error) {
      console.error('Error regenerating section:', error);

      // Revert section status on error
      const revertedSections = proposal.sections.map(section =>
        section.id === sectionId
          ? { ...section, status: 'generated' as const }
          : section
      );
      setProposal({ ...proposal, sections: revertedSections });

      toast({
        title: "Regeneration Failed",
        description: `Failed to regenerate section: ${error.message}`,
        variant: "destructive",
      });
    }
  };

  const saveProposal = async () => {
    if (!proposal || !tenderId) return;

    try {
      const { error } = await supabase
        .from('proposals')
        .upsert({
          tender_id: tenderId,
          user_id: user?.id,
          title: proposal.title,
          content: JSON.stringify(proposal),
          status: 'draft',
          version: 1,
          estimated_cost: proposal.pricing.totalCost,
          delivery_timeline: proposal.timeline.totalDuration,
          team_composition: proposal.teamComposition
        });

      if (error) throw error;

      toast({
        title: "Proposal Saved",
        description: "Your proposal has been saved successfully",
      });
    } catch (error) {
      console.error('Error saving proposal:', error);
      toast({
        title: "Save Failed",
        description: "Failed to save proposal. Please try again.",
        variant: "destructive",
      });
    }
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
                <p className="text-muted-foreground">Loading proposal generator...</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (generating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
        <Header />
        <div className="p-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-center h-64">
              <div className="text-center space-y-4 max-w-md">
                <Sparkles className="h-12 w-12 animate-pulse mx-auto text-primary" />
                <h3 className="text-xl font-semibold">Generating Your Proposal</h3>
                <p className="text-muted-foreground">
                  Harry AI is crafting a compelling proposal based on the tender requirements and your company profile...
                </p>
                <div className="w-full max-w-sm mx-auto">
                  <Progress value={75} className="h-3" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Analyzing requirements • Matching capabilities • Crafting content
                </p>
              </div>
            </div>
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
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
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
              <h1 className="text-3xl font-bold text-foreground">Proposal Generator</h1>
              <p className="text-muted-foreground">
                AI-powered proposal creation for {tender?.title}
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={saveProposal}>
                Save Draft
              </Button>
              <Button variant="gradient" className="gap-2" onClick={handleSubmitProposal}>
                <Send className="h-4 w-4" />
                Submit Proposal
              </Button>
            </div>
          </div>

          {proposal && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Navigation Sidebar */}
              <div className="lg:col-span-1">
                <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm sticky top-6">
                  <CardHeader>
                    <CardTitle className="text-lg">Proposal Sections</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <button
                      className={`w-full text-left p-2 rounded-lg transition-colors ${
                        currentSection === 'overview' ? 'bg-primary/10 text-primary' : 'hover:bg-accent'
                      }`}
                      onClick={() => setCurrentSection('overview')}
                    >
                      <div className="text-sm font-medium">Overview</div>
                    </button>
                    <button
                      className={`w-full text-left p-2 rounded-lg transition-colors ${
                        currentSection === 'content' ? 'bg-primary/10 text-primary' : 'hover:bg-accent'
                      }`}
                      onClick={() => setCurrentSection('content')}
                    >
                      <div className="text-sm font-medium">Content Sections</div>
                    </button>
                    <button
                      className={`w-full text-left p-2 rounded-lg transition-colors ${
                        currentSection === 'team' ? 'bg-primary/10 text-primary' : 'hover:bg-accent'
                      }`}
                      onClick={() => setCurrentSection('team')}
                    >
                      <div className="text-sm font-medium">Team & Timeline</div>
                    </button>
                    <button
                      className={`w-full text-left p-2 rounded-lg transition-colors ${
                        currentSection === 'pricing' ? 'bg-primary/10 text-primary' : 'hover:bg-accent'
                      }`}
                      onClick={() => setCurrentSection('pricing')}
                    >
                      <div className="text-sm font-medium">Pricing</div>
                    </button>
                  </CardContent>
                </Card>
              </div>

              {/* Main Content */}
              <div className="lg:col-span-3 space-y-6">
                {currentSection === 'overview' && (
                  <div className="space-y-6">
                    {/* Executive Summary */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Executive Summary
                        </CardTitle>
                        <CardDescription>
                          High-level overview of your proposal
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={proposal.executiveSummary}
                          onChange={(e) => setProposal({
                            ...proposal,
                            executiveSummary: e.target.value
                          })}
                          rows={8}
                          className="w-full"
                        />
                        <div className="flex justify-between items-center mt-4">
                          <Badge variant="secondary">
                            {proposal.executiveSummary.split(' ').length} words
                          </Badge>
                          <Button size="sm" variant="outline" className="gap-2">
                            <RefreshCw className="h-4 w-4" />
                            Regenerate
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Proposal Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Total Sections</p>
                              <p className="text-xl font-bold">{proposal.sections.length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-green-50 text-green-600">
                              <CheckCircle className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Word Count</p>
                              <p className="text-xl font-bold">
                                {proposal.sections.reduce((total, section) => total + section.wordCount, 0)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                              <DollarSign className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Total Value</p>
                              <p className="text-xl font-bold">₹{(proposal.pricing.totalCost / 100000).toFixed(1)}L</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}

                {currentSection === 'content' && (
                  <div className="space-y-6">
                    {proposal.sections.map((section, index) => (
                      <Card key={section.id} className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2">
                              <span className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs">
                                {index + 1}
                              </span>
                              {section.title}
                            </CardTitle>
                            <div className="flex items-center gap-2">
                              <Badge 
                                variant={section.status === 'generated' ? 'default' : 'secondary'}
                              >
                                {section.status}
                              </Badge>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => regenerateSection(section.id)}
                                className="gap-2"
                              >
                                <RefreshCw className="h-4 w-4" />
                                Regenerate
                              </Button>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <Textarea
                            value={section.content}
                            onChange={(e) => {
                              const updatedSections = proposal.sections.map(s =>
                                s.id === section.id 
                                  ? { ...s, content: e.target.value, wordCount: e.target.value.split(' ').length }
                                  : s
                              );
                              setProposal({ ...proposal, sections: updatedSections });
                            }}
                            rows={12}
                            className="w-full"
                          />
                          <div className="flex justify-between items-center mt-4">
                            <Badge variant="secondary">
                              {section.wordCount} words
                            </Badge>
                            <Button size="sm" variant="ghost" className="gap-2">
                              <Edit className="h-4 w-4" />
                              Edit
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {currentSection === 'team' && (
                  <div className="space-y-6">
                    {/* Team Composition */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Users className="h-5 w-5" />
                          Team Composition
                        </CardTitle>
                        <CardDescription>
                          Proposed team structure for the project
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Project Manager</Label>
                            <Input
                              value={proposal.teamComposition.projectManager}
                              onChange={(e) => setProposal({
                                ...proposal,
                                teamComposition: {
                                  ...proposal.teamComposition,
                                  projectManager: e.target.value
                                }
                              })}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Technical Lead</Label>
                            <Input
                              value={proposal.teamComposition.techLead}
                              onChange={(e) => setProposal({
                                ...proposal,
                                teamComposition: {
                                  ...proposal.teamComposition,
                                  techLead: e.target.value
                                }
                              })}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Developers</Label>
                            <Input
                              type="number"
                              value={proposal.teamComposition.developers}
                              onChange={(e) => setProposal({
                                ...proposal,
                                teamComposition: {
                                  ...proposal.teamComposition,
                                  developers: parseInt(e.target.value) || 0
                                }
                              })}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Designers</Label>
                            <Input
                              type="number"
                              value={proposal.teamComposition.designers}
                              onChange={(e) => setProposal({
                                ...proposal,
                                teamComposition: {
                                  ...proposal.teamComposition,
                                  designers: parseInt(e.target.value) || 0
                                }
                              })}
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Timeline */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Calendar className="h-5 w-5" />
                          Project Timeline
                        </CardTitle>
                        <CardDescription>
                          Detailed project phases and deliverables
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex items-center gap-4">
                            <Label className="w-32">Total Duration:</Label>
                            <Input
                              value={proposal.timeline.totalDuration}
                              onChange={(e) => setProposal({
                                ...proposal,
                                timeline: {
                                  ...proposal.timeline,
                                  totalDuration: e.target.value
                                }
                              })}
                              className="max-w-48"
                            />
                          </div>
                          
                          <Separator />
                          
                          <div className="space-y-4">
                            <h4 className="font-medium">Project Phases</h4>
                            {proposal.timeline.phases.map((phase, index) => (
                              <div key={index} className="p-4 border rounded-lg bg-background/50">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                  <div className="space-y-2">
                                    <Label>Phase Name</Label>
                                    <Input
                                      value={phase.name}
                                      onChange={(e) => {
                                        const updatedPhases = [...proposal.timeline.phases];
                                        updatedPhases[index] = { ...phase, name: e.target.value };
                                        setProposal({
                                          ...proposal,
                                          timeline: { ...proposal.timeline, phases: updatedPhases }
                                        });
                                      }}
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label>Duration</Label>
                                    <Input
                                      value={phase.duration}
                                      onChange={(e) => {
                                        const updatedPhases = [...proposal.timeline.phases];
                                        updatedPhases[index] = { ...phase, duration: e.target.value };
                                        setProposal({
                                          ...proposal,
                                          timeline: { ...proposal.timeline, phases: updatedPhases }
                                        });
                                      }}
                                    />
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <Label>Deliverables</Label>
                                  <div className="flex flex-wrap gap-2">
                                    {phase.deliverables.map((deliverable, dIndex) => (
                                      <Badge key={dIndex} variant="secondary">
                                        {deliverable}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {currentSection === 'pricing' && (
                  <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        Pricing Breakdown
                      </CardTitle>
                      <CardDescription>
                        Detailed cost structure for the project
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="text-center p-6 bg-primary/5 rounded-lg border border-primary/20">
                        <h3 className="text-2xl font-bold text-primary">
                          ₹{(proposal.pricing.totalCost / 100000).toFixed(1)} Lakhs
                        </h3>
                        <p className="text-muted-foreground">Total Project Cost</p>
                      </div>

                      <div className="space-y-4">
                        <h4 className="font-medium">Cost Breakdown</h4>
                        {proposal.pricing.breakdown.map((item, index) => (
                          <div key={index} className="flex items-center justify-between p-4 border rounded-lg bg-background/50">
                            <div className="flex-1">
                              <h5 className="font-medium">{item.category}</h5>
                              <p className="text-sm text-muted-foreground">{item.description}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold">₹{(item.amount / 100000).toFixed(1)}L</p>
                              <p className="text-xs text-muted-foreground">
                                {((item.amount / proposal.pricing.totalCost) * 100).toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProposalGenerator;