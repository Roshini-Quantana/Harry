import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  Upload, 
  FileText, 
  TrendingUp, 
  Clock, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  PlusCircle,
  BarChart3,
  Brain,
  Users,
  Calendar,
  Trash2
} from 'lucide-react';
import { format } from 'date-fns';

interface Tender {
  id: string;
  title: string;
  status: string;
  eligibility_status: string | null;
  risk_level: string | null;
  recommendation: string | null;
  submission_deadline: string | null;
  estimated_value: number | null;
  created_at: string;
}

interface Proposal {
  id: string;
  title: string;
  status: string;
  version: number;
  created_at: string;
}

interface DashboardStats {
  totalTenders: number;
  activeTenders: number;
  eligibleTenders: number;
  totalProposals: number;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalTenders: 0,
    activeTenders: 0,
    eligibleTenders: 0,
    totalProposals: 0,
  });
  const [loading, setLoading] = useState(true);
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch all tenders
      const { data: tendersData, error: tendersError } = await supabase
        .from('tenders')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (tendersError) throw tendersError;

      // Fetch recent proposals
      const { data: proposalsData, error: proposalsError } = await supabase
        .from('proposals')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (proposalsError) throw proposalsError;

      // Calculate stats
      const { data: allTenders } = await supabase
        .from('tenders')
        .select('*')
        .eq('user_id', user?.id);

      const { data: allProposals } = await supabase
        .from('proposals')
        .select('*')
        .eq('user_id', user?.id);

      setTenders(tendersData || []);
      setProposals(proposalsData || []);
      
      setStats({
        totalTenders: allTenders?.length || 0,
        activeTenders: allTenders?.filter(t => t.status === 'pending' || t.status === 'analyzing').length || 0,
        eligibleTenders: allTenders?.filter(t => t.eligibility_status === 'eligible').length || 0,
        totalProposals: allProposals?.length || 0,
      });

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUploadTender = () => {
    navigate('/tender-upload');
  };

  const handleAnalytics = () => {
    navigate('/analytics');
  };

  const handleGenerateProposal = async () => {
    // Find the first eligible tender from all tenders, not just recent ones
    const { data: allTenders, error } = await supabase
      .from('tenders')
      .select('*')
      .eq('user_id', user?.id)
      .eq('eligibility_status', 'eligible')
      .order('created_at', { ascending: false })
      .limit(1);
    
    if (error) {
      console.error('Error fetching eligible tenders:', error);
      toast({
        title: "Error",
        description: "Failed to fetch eligible tenders. Please try again.",
        variant: "destructive",
      });
      return;
    }
    
    if (!allTenders || allTenders.length === 0) {
      toast({
        title: "No Eligible Tenders",
        description: "Please upload and analyze tenders first to check eligibility.",
        variant: "destructive",
      });
      return;
    }
    
    const eligibleTender = allTenders[0];
    console.log('Navigating to proposal generator with tender:', eligibleTender);
    
    // Navigate to proposal generator with the eligible tender
    navigate(`/proposal-generator?tender=${eligibleTender.id}`);
  };

  const handleAIAnalysis = async () => {
    if (stats.totalTenders === 0) {
      toast({
        title: "No Tenders Found",
        description: "Please upload tenders first to analyze.",
        variant: "destructive",
      });
      return;
    }

    try {
      toast({
        title: "AI Analysis Started",
        description: "Running comprehensive eligibility analysis on all tenders...",
      });

      // Get company profile first
      const { data: companyProfile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (profileError) {
        throw new Error('Company profile not found. Please complete your company profile first.');
      }

      // Get all tenders for analysis
      const { data: allTenders, error: fetchError } = await supabase
        .from('tenders')
        .select('id, title, eligibility_status, risk_level, recommendation, analysis_data, extracted_text')
        .eq('user_id', user?.id);

      if (fetchError) {
        throw new Error(`Failed to fetch tenders: ${fetchError.message}`);
      }

      if (!allTenders || allTenders.length === 0) {
        throw new Error('No tenders found to analyze');
      }

      let processedCount = 0;

      // Process each tender
      for (const tender of allTenders) {
        try {
          // Extract tender requirements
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
              tenderId: tender.id,
              companyProfile: companyProfile,
              tenderRequirements: tenderRequirements
            })
          });

          if (response.ok) {
            const result = await response.json();
            if (result.success) {
              processedCount++;
            }
          }

          // Add small delay to avoid overwhelming the API
          await new Promise(resolve => setTimeout(resolve, 500));

        } catch (tenderError) {
          console.error(`Error processing tender ${tender.title}:`, tenderError);
        }
      }

      toast({
        title: "Analysis Complete",
        description: `Successfully analyzed ${processedCount} tenders with AI-powered eligibility assessment.`,
      });

      // Refresh dashboard data
      fetchDashboardData();

    } catch (error) {
      console.error('Error running AI analysis:', error);
      toast({
        title: "Analysis Failed",
        description: `Failed to run AI analysis: ${error.message}`,
        variant: "destructive",
      });
    }
  };

  const handleViewTender = (tenderId: string) => {
    navigate(`/tender-analysis/${tenderId}`);
  };

  const handleDeleteTender = async (tenderId: string, tenderTitle: string) => {
    try {
      const { error } = await supabase
        .from('tenders')
        .delete()
        .eq('id', tenderId)
        .eq('user_id', user?.id);

      if (error) throw error;

      toast({
        title: "Tender Deleted",
        description: `${tenderTitle} has been deleted successfully.`,
      });

      // Refresh dashboard data
      fetchDashboardData();
    } catch (error) {
      console.error('Error deleting tender:', error);
      toast({
        title: "Delete Failed",
        description: "Failed to delete tender. Please try again.",
        variant: "destructive",
      });
    }
  };
  const handleEditProposal = (proposalId: string) => {
    // First get the proposal data to find the associated tender
    const editProposal = async () => {
      try {
        const { data: proposal, error } = await supabase
          .from('proposals')
          .select('*')
          .eq('id', proposalId)
          .eq('user_id', user?.id)
          .single();

        if (error) {
          console.error('Error fetching proposal:', error);
          toast({
            title: "Error",
            description: "Failed to load proposal. Please try again.",
            variant: "destructive",
          });
          return;
        }

        if (!proposal) {
          toast({
            title: "Proposal Not Found",
            description: "The selected proposal could not be found.",
            variant: "destructive",
          });
          return;
        }

        // Navigate to proposal generator with both tender and proposal IDs
        if (proposal.tender_id) {
          navigate(`/proposal-generator?tender=${proposal.tender_id}&proposal=${proposalId}`);
        } else {
          navigate(`/proposal-generator?proposal=${proposalId}`);
        }
      } catch (error) {
        console.error('Error in editProposal:', error);
        toast({
          title: "Error",
          description: "Failed to open proposal editor.",
          variant: "destructive",
        });
      }
    };
    
    editProposal();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-success" />;
      case 'pending':
      case 'analyzing':
        return <Clock className="h-4 w-4 text-warning" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-destructive" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getEligibilityBadge = (eligibility: string | null) => {
    switch (eligibility) {
      case 'eligible':
        return <Badge variant="secondary" className="bg-success/10 text-success">Eligible</Badge>;
      case 'needs_review':
        return <Badge variant="secondary" className="bg-warning/10 text-warning">Needs Review</Badge>;
      case 'not_eligible':
        return <Badge variant="secondary" className="bg-destructive/10 text-destructive">Not Eligible</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/30 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center justify-center h-64">
            <div className="text-center space-y-4">
              <Brain className="h-8 w-8 animate-pulse mx-auto text-primary" />
              <p className="text-muted-foreground">Loading your dashboard...</p>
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
            <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back! Here's your tender analysis overview.</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="gap-2" onClick={handleAnalytics}>
              <BarChart3 className="h-4 w-4" />
              Analytics
            </Button>
            <Button variant="gradient" className="gap-2" onClick={handleUploadTender}>
              <PlusCircle className="h-4 w-4" />
              Upload Tender
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tenders</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTenders}</div>
              <p className="text-xs text-muted-foreground">
                All tender documents uploaded
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Analysis</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeTenders}</div>
              <p className="text-xs text-muted-foreground">
                Currently being processed
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Eligible Tenders</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{stats.eligibleTenders}</div>
              <p className="text-xs text-muted-foreground">
                Ready for proposal generation
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Proposals</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalProposals}</div>
              <p className="text-xs text-muted-foreground">
                Generated and in progress
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Recent Tenders */}
          <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                All Tenders
              </CardTitle>
              <CardDescription>
                All tender documents and their analysis status
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {tenders.length === 0 ? (
                <div className="text-center py-8">
                  <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No tenders uploaded yet</p>
                  <Button variant="outline" className="mt-3" onClick={handleUploadTender}>
                    Upload Your First Tender
                  </Button>
                </div>
              ) : (
                tenders.map((tender) => (
                  <div key={tender.id} className="flex items-center justify-between p-4 rounded-lg border bg-background/50 group">
                    <div className="flex items-start gap-3">
                      {getStatusIcon(tender.status)}
                      <div className="space-y-1">
                        <p className="font-medium text-sm">{tender.title}</p>
                        <div className="flex items-center gap-2">
                          {getEligibilityBadge(tender.eligibility_status)}
                          {tender.submission_deadline && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              {format(new Date(tender.submission_deadline), 'MMM dd')}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => handleViewTender(tender.id)}>
                        View
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteTender(tender.id, tender.title)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Proposals */}
          <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Recent Proposals
              </CardTitle>
              <CardDescription>
                Latest proposal drafts and submissions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {proposals.length === 0 ? (
                <div className="text-center py-8">
                  <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No proposals generated yet</p>
                  <Button variant="outline" className="mt-3" onClick={handleGenerateProposal}>
                    Generate First Proposal
                  </Button>
                </div>
              ) : (
                proposals.map((proposal) => (
                  <div key={proposal.id} className="flex items-center justify-between p-4 rounded-lg border bg-background/50">
                    <div className="space-y-1">
                      <p className="font-medium text-sm">{proposal.title}</p>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">v{proposal.version}</Badge>
                        <span className="text-xs text-muted-foreground capitalize">
                          {proposal.status}
                        </span>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleEditProposal(proposal.id)}>
                      Edit
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Get started with your tender analysis workflow
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button variant="outline" className="h-24 flex-col gap-2" onClick={handleUploadTender}>
                <Upload className="h-6 w-6" />
                <span>Upload Tender</span>
              </Button>
              <Button variant="outline" className="h-24 flex-col gap-2" onClick={handleGenerateProposal}>
                <FileText className="h-6 w-6" />
                <span>Generate Proposal</span>
              </Button>
              <Button variant="outline" className="h-24 flex-col gap-2" onClick={handleAIAnalysis}>
                <Brain className="h-6 w-6" />
                <span>Process Analysis</span>
              </Button>
            </div>
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;