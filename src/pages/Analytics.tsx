import React, { useState, useEffect } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  FileText, 
  CheckCircle, 
  XCircle,
  AlertTriangle,
  Calendar,
  DollarSign,
  Target,
  Brain,
  ArrowLeft,
  PieChart,
  Activity
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart
} from 'recharts';

interface AnalyticsData {
  tenderStats: {
    total: number;
    eligible: number;
    notEligible: number;
    needsReview: number;
    byMonth: Array<{ month: string; count: number; eligible: number }>;
  };
  riskAnalysis: {
    low: number;
    medium: number;
    high: number;
    distribution: Array<{ name: string; value: number; color: string }>;
  };
  financialMetrics: {
    totalValue: number;
    averageValue: number;
    valueByCategory: Array<{ category: string; value: number }>;
  };
  performanceMetrics: {
    successRate: number;
    avgProcessingTime: number;
    proposalsGenerated: number;
  };
}

const Analytics = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30d');

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user, timeRange]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);

      // Fetch all tenders for analytics
      const { data: tenders, error: tendersError } = await supabase
        .from('tenders')
        .select('*')
        .eq('user_id', user?.id);

      if (tendersError) throw tendersError;

      // Fetch all proposals for analytics
      const { data: proposals, error: proposalsError } = await supabase
        .from('proposals')
        .select('*')
        .eq('user_id', user?.id);

      if (proposalsError) throw proposalsError;

      // Process analytics data
      const tendersData = tenders || [];
      const proposalsData = proposals || [];

      // Calculate tender stats
      const eligible = tendersData.filter(t => t.eligibility_status === 'eligible').length;
      const notEligible = tendersData.filter(t => t.eligibility_status === 'not_eligible').length;
      const needsReview = tendersData.filter(t => t.eligibility_status === 'needs_review').length;

      // Group by month for trend analysis
      const monthlyData = tendersData.reduce((acc: any, tender) => {
        const month = new Date(tender.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (!acc[month]) {
          acc[month] = { month, count: 0, eligible: 0 };
        }
        acc[month].count++;
        if (tender.eligibility_status === 'eligible') {
          acc[month].eligible++;
        }
        return acc;
      }, {});

      // Risk distribution
      const lowRisk = tendersData.filter(t => t.risk_level === 'low').length;
      const mediumRisk = tendersData.filter(t => t.risk_level === 'medium').length;
      const highRisk = tendersData.filter(t => t.risk_level === 'high').length;

      // Financial metrics
      const totalValue = tendersData.reduce((sum, t) => sum + (t.estimated_value || 0), 0);
      const averageValue = tendersData.length > 0 ? totalValue / tendersData.length : 0;

      // Category analysis
      const categoryData = tendersData.reduce((acc: any, tender) => {
        const category = tender.analysis_data?.category || 'General';
        if (!acc[category]) {
          acc[category] = { category, value: 0 };
        }
        acc[category].value += tender.estimated_value || 0;
        return acc;
      }, {});

      const analyticsData: AnalyticsData = {
        tenderStats: {
          total: tendersData.length,
          eligible,
          notEligible,
          needsReview,
          byMonth: Object.values(monthlyData)
        },
        riskAnalysis: {
          low: lowRisk,
          medium: mediumRisk,
          high: highRisk,
          distribution: [
            { name: 'Low Risk', value: lowRisk, color: '#10b981' },
            { name: 'Medium Risk', value: mediumRisk, color: '#f59e0b' },
            { name: 'High Risk', value: highRisk, color: '#ef4444' }
          ]
        },
        financialMetrics: {
          totalValue,
          averageValue,
          valueByCategory: Object.values(categoryData)
        },
        performanceMetrics: {
          successRate: tendersData.length > 0 ? (eligible / tendersData.length) * 100 : 0,
          avgProcessingTime: 2.5, // Mock data
          proposalsGenerated: proposalsData.length
        }
      };

      setAnalytics(analyticsData);

    } catch (error) {
      console.error('Error fetching analytics:', error);
      toast({
        title: "Error",
        description: "Failed to load analytics data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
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
                <BarChart3 className="h-8 w-8 animate-pulse mx-auto text-primary" />
                <p className="text-muted-foreground">Loading analytics...</p>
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
              <h1 className="text-3xl font-bold text-foreground">Analytics</h1>
              <p className="text-muted-foreground">
                Comprehensive insights into your tender analysis performance
              </p>
            </div>
            <div className="flex gap-3">
              <Button 
                variant={timeRange === '7d' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => setTimeRange('7d')}
              >
                7 Days
              </Button>
              <Button 
                variant={timeRange === '30d' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => setTimeRange('30d')}
              >
                30 Days
              </Button>
              <Button 
                variant={timeRange === '90d' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => setTimeRange('90d')}
              >
                90 Days
              </Button>
            </div>
          </div>

          {analytics && (
            <>
              {/* Key Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                    <TrendingUp className="h-4 w-4 text-success" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-success">
                      {analytics.performanceMetrics.successRate.toFixed(1)}%
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Eligible tenders ratio
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Value</CardTitle>
                    <DollarSign className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      ₹{(analytics.financialMetrics.totalValue / 10000000).toFixed(1)}Cr
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Combined tender value
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Avg Processing</CardTitle>
                    <Activity className="h-4 w-4 text-warning" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analytics.performanceMetrics.avgProcessingTime}min
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Document analysis time
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-soft bg-card/50 backdrop-blur-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Proposals</CardTitle>
                    <FileText className="h-4 w-4 text-secondary" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analytics.performanceMetrics.proposalsGenerated}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Generated proposals
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Tabs defaultValue="overview" className="space-y-6">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="eligibility">Eligibility</TabsTrigger>
                  <TabsTrigger value="risk">Risk Analysis</TabsTrigger>
                  <TabsTrigger value="financial">Financial</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Tender Trends */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Tender Upload Trends</CardTitle>
                        <CardDescription>Monthly tender upload and eligibility trends</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="h-80">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={analytics.tenderStats.byMonth}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="month" />
                              <YAxis />
                              <Tooltip />
                              <Area 
                                type="monotone" 
                                dataKey="count" 
                                stackId="1"
                                stroke="#3b82f6" 
                                fill="#3b82f6" 
                                fillOpacity={0.3}
                                name="Total Tenders"
                              />
                              <Area 
                                type="monotone" 
                                dataKey="eligible" 
                                stackId="2"
                                stroke="#10b981" 
                                fill="#10b981" 
                                fillOpacity={0.6}
                                name="Eligible Tenders"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Risk Distribution */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Risk Distribution</CardTitle>
                        <CardDescription>Breakdown of tender risk levels</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="h-80">
                          <ResponsiveContainer width="100%" height="100%">
                            <RechartsPieChart>
                              <Pie
                                data={analytics.riskAnalysis.distribution}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                outerRadius={80}
                                fill="#8884d8"
                                dataKey="value"
                              >
                                {analytics.riskAnalysis.distribution.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip />
                            </RechartsPieChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="eligibility" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Eligibility Summary */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Target className="h-5 w-5" />
                          Eligibility Summary
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CheckCircle className="h-4 w-4 text-success" />
                              <span className="text-sm">Eligible</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{analytics.tenderStats.eligible}</span>
                              <Badge variant="secondary" className="bg-success/10 text-success">
                                {analytics.tenderStats.total > 0 ? 
                                  ((analytics.tenderStats.eligible / analytics.tenderStats.total) * 100).toFixed(1) : 0}%
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-warning" />
                              <span className="text-sm">Needs Review</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{analytics.tenderStats.needsReview}</span>
                              <Badge variant="secondary" className="bg-warning/10 text-warning">
                                {analytics.tenderStats.total > 0 ? 
                                  ((analytics.tenderStats.needsReview / analytics.tenderStats.total) * 100).toFixed(1) : 0}%
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-destructive" />
                              <span className="text-sm">Not Eligible</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{analytics.tenderStats.notEligible}</span>
                              <Badge variant="secondary" className="bg-destructive/10 text-destructive">
                                {analytics.tenderStats.total > 0 ? 
                                  ((analytics.tenderStats.notEligible / analytics.tenderStats.total) * 100).toFixed(1) : 0}%
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Eligibility Trends */}
                    <div className="lg:col-span-2">
                      <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                        <CardHeader>
                          <CardTitle>Eligibility Trends</CardTitle>
                          <CardDescription>Track your eligibility success over time</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="h-80">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={analytics.tenderStats.byMonth}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="month" />
                                <YAxis />
                                <Tooltip />
                                <Line 
                                  type="monotone" 
                                  dataKey="count" 
                                  stroke="#3b82f6" 
                                  strokeWidth={2}
                                  name="Total Tenders"
                                />
                                <Line 
                                  type="monotone" 
                                  dataKey="eligible" 
                                  stroke="#10b981" 
                                  strokeWidth={2}
                                  name="Eligible Tenders"
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="risk" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Risk Metrics */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5" />
                          Risk Metrics
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div className="space-y-2">
                            <div className="text-2xl font-bold text-success">{analytics.riskAnalysis.low}</div>
                            <p className="text-xs text-muted-foreground">Low Risk</p>
                          </div>
                          <div className="space-y-2">
                            <div className="text-2xl font-bold text-warning">{analytics.riskAnalysis.medium}</div>
                            <p className="text-xs text-muted-foreground">Medium Risk</p>
                          </div>
                          <div className="space-y-2">
                            <div className="text-2xl font-bold text-destructive">{analytics.riskAnalysis.high}</div>
                            <p className="text-xs text-muted-foreground">High Risk</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Risk Distribution Chart */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Risk Distribution</CardTitle>
                        <CardDescription>Visual breakdown of risk levels</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics.riskAnalysis.distribution}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="name" />
                              <YAxis />
                              <Tooltip />
                              <Bar dataKey="value" fill="#3b82f6" />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="financial" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Financial Overview */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <DollarSign className="h-5 w-5" />
                          Financial Overview
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="space-y-4">
                          <div>
                            <Label className="text-sm text-muted-foreground">Total Portfolio Value</Label>
                            <p className="text-2xl font-bold">₹{(analytics.financialMetrics.totalValue / 10000000).toFixed(1)} Crores</p>
                          </div>
                          <div>
                            <Label className="text-sm text-muted-foreground">Average Tender Value</Label>
                            <p className="text-xl font-bold">₹{(analytics.financialMetrics.averageValue / 100000).toFixed(1)} Lakhs</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Value by Category */}
                    <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Value by Category</CardTitle>
                        <CardDescription>Tender value distribution across categories</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics.financialMetrics.valueByCategory}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="category" />
                              <YAxis />
                              <Tooltip 
                                formatter={(value: number) => [`₹${(value / 100000).toFixed(1)}L`, 'Value']}
                              />
                              <Bar dataKey="value" fill="#3b82f6" />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Performance Insights */}
              <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-5 w-5" />
                    AI Performance Insights
                  </CardTitle>
                  <CardDescription>
                    Key insights from your tender analysis patterns
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                      <h4 className="font-medium text-sm mb-2">Most Common Category</h4>
                      <p className="text-lg font-bold text-primary">
                        {analytics.financialMetrics.valueByCategory.length > 0 
                          ? analytics.financialMetrics.valueByCategory.reduce((prev, current) => 
                              prev.value > current.value ? prev : current
                            ).category
                          : 'No data'
                        }
                      </p>
                    </div>
                    
                    <div className="p-4 rounded-lg bg-success/5 border border-success/20">
                      <h4 className="font-medium text-sm mb-2">Success Rate Trend</h4>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-success" />
                        <p className="text-lg font-bold text-success">
                          {analytics.performanceMetrics.successRate.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    
                    <div className="p-4 rounded-lg bg-warning/5 border border-warning/20">
                      <h4 className="font-medium text-sm mb-2">Avg Risk Level</h4>
                      <p className="text-lg font-bold text-warning">
                        {analytics.riskAnalysis.medium > analytics.riskAnalysis.low && 
                         analytics.riskAnalysis.medium > analytics.riskAnalysis.high ? 'Medium' :
                         analytics.riskAnalysis.high > analytics.riskAnalysis.low ? 'High' : 'Low'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {!analytics && (
            <Card className="border-0 shadow-medium bg-card/50 backdrop-blur-sm">
              <CardContent className="p-8 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Analytics Data</h3>
                <p className="text-muted-foreground mb-4">
                  Upload and analyze some tenders to see your analytics dashboard
                </p>
                <Button onClick={() => navigate('/tender-upload')} className="gap-2">
                  <FileText className="h-4 w-4" />
                  Upload First Tender
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Analytics;