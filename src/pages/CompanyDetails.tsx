import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Award, 
  Users, 
  DollarSign,
  Code,
  FileText,
  Shield,
  Target,
  Plus,
  X,
  ArrowLeft
} from 'lucide-react';

const companySchema = z.object({
  company_name: z.string().min(2, 'Company name must be at least 2 characters'),
  registration_number: z.string().min(1, 'Registration number is required'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postal_code: z.string().min(3, 'Postal code is required'),
  country: z.string().min(2, 'Country is required'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  email: z.string().email('Invalid email address'),
  website: z.string().url().optional().or(z.literal('')),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  established_year: z.string().min(4, 'Year is required'),
  employee_count: z.string().min(1, 'Employee count is required'),
  annual_revenue: z.string().optional(),
});

type CompanyFormData = z.infer<typeof companySchema>;

interface CompanyProfile extends CompanyFormData {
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

const CompanyDetails = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<CompanyProfile | null>(null);

  // Form for basic company details
  const form = useForm<CompanyFormData>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      company_name: '',
      registration_number: '',
      address: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'India',
      phone: '',
      email: '',
      website: '',
      description: '',
      established_year: '',
      employee_count: '',
      annual_revenue: '',
    },
  });

  // State for dynamic arrays
  const [certifications, setCertifications] = useState<string[]>([]);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [techStack, setTechStack] = useState<string[]>([]);
  const [newCertification, setNewCertification] = useState('');
  const [newCapability, setNewCapability] = useState('');
  const [newTech, setNewTech] = useState('');

  // Financial limits state
  const [financialLimits, setFinancialLimits] = useState({
    max_project_value: '',
    max_bid_security: '',
    credit_terms_limit: '',
  });

  // Risk preferences state
  const [riskPreferences, setRiskPreferences] = useState({
    max_penalty_percentage: '',
    min_advance_payment: '',
    preferred_industries: [] as string[],
  });

  const [newIndustry, setNewIndustry] = useState('');

  useEffect(() => {
    if (user) {
      fetchCompanyProfile();
    }
  }, [user]);

  const fetchCompanyProfile = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        // Populate form with all fetched data
        const formData = {
          company_name: data.company_name || '',
          registration_number: data.registration_number || '',
          address: data.address || '',
          city: data.city || '',
          state: data.state || '',
          postal_code: data.postal_code || '',
          country: data.country || 'India',
          phone: data.phone || '',
          email: data.email || '',
          website: data.website || '',
          description: data.description || '',
          established_year: data.established_year || '',
          employee_count: data.employee_count || '',
          annual_revenue: data.annual_revenue || '',
        };
        form.reset(formData);
        
        // Load JSON data
        setCertifications(data.certifications || []);
        setCapabilities(data.capabilities || []);
        setTechStack(data.tech_stack || []);
        setFinancialLimits(data.financial_limits || {
          max_project_value: '',
          max_bid_security: '',
          credit_terms_limit: '',
        });
        setRiskPreferences({
          max_penalty_percentage: data.risk_preferences?.max_penalty_percentage || '',
          min_advance_payment: data.risk_preferences?.min_advance_payment || '',
          preferred_industries: data.risk_preferences?.preferred_industries || [],
        });
      }
    } catch (error) {
      console.error('Error fetching company profile:', error);
      toast({
        title: "Error",
        description: "Failed to load company profile",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: CompanyFormData) => {
    try {
      setSaving(true);
      
      const profileData = {
        ...data,
        user_id: user?.id,
        certifications,
        capabilities,
        tech_stack: techStack,
        financial_limits: financialLimits,
        risk_preferences: riskPreferences,
        updated_at: new Date().toISOString(),
      };

      // Save complete company profile data
      const { error } = await supabase
        .from('profiles')
        .upsert({
          ...profileData,
          full_name: user?.user_metadata?.full_name || data.company_name || '',
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Company profile saved successfully. All your information has been preserved.",
      });
    } catch (error) {
      console.error('Error saving company profile:', error);
      toast({
        title: "Error",
        description: "Failed to save company profile",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const addCertification = () => {
    if (newCertification.trim()) {
      setCertifications([...certifications, newCertification.trim()]);
      setNewCertification('');
    }
  };

  const removeCertification = (index: number) => {
    setCertifications(certifications.filter((_, i) => i !== index));
  };

  const addCapability = () => {
    if (newCapability.trim()) {
      setCapabilities([...capabilities, newCapability.trim()]);
      setNewCapability('');
    }
  };

  const removeCapability = (index: number) => {
    setCapabilities(capabilities.filter((_, i) => i !== index));
  };

  const addTech = () => {
    if (newTech.trim()) {
      setTechStack([...techStack, newTech.trim()]);
      setNewTech('');
    }
  };

  const removeTech = (index: number) => {
    setTechStack(techStack.filter((_, i) => i !== index));
  };

  const addIndustry = () => {
    if (newIndustry.trim()) {
      setRiskPreferences({
        ...riskPreferences,
        preferred_industries: [...riskPreferences.preferred_industries, newIndustry.trim()]
      });
      setNewIndustry('');
    }
  };

  const removeIndustry = (index: number) => {
    setRiskPreferences({
      ...riskPreferences,
      preferred_industries: riskPreferences.preferred_industries.filter((_, i) => i !== index)
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
        <Header />
        <div className="p-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-center h-64">
              <div className="text-center space-y-4">
                <Building2 className="h-8 w-8 animate-pulse mx-auto text-primary" />
                <p className="text-muted-foreground">Loading company profile...</p>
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
              <h1 className="text-3xl font-bold text-foreground">Company Profile</h1>
              <p className="text-muted-foreground">
                Manage your company details for accurate tender qualification and proposal generation
              </p>
            </div>
          </div>

          <Tabs defaultValue="basic" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="capabilities">Capabilities</TabsTrigger>
              <TabsTrigger value="financial">Financial</TabsTrigger>
              <TabsTrigger value="preferences">Preferences</TabsTrigger>
            </TabsList>

            <form onSubmit={form.handleSubmit(onSubmit)}>
              <TabsContent value="basic" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5" />
                      Company Information
                    </CardTitle>
                    <CardDescription>
                      Basic company details and contact information
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="company_name">Company Name *</Label>
                        <Input
                          id="company_name"
                          {...form.register('company_name')}
                          placeholder="Quantana Analytics"
                        />
                        {form.formState.errors.company_name && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.company_name.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="registration_number">Registration Number *</Label>
                        <Input
                          id="registration_number"
                          {...form.register('registration_number')}
                          placeholder="CIN/Registration number"
                        />
                        {form.formState.errors.registration_number && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.registration_number.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">Email *</Label>
                        <Input
                          id="email"
                          type="email"
                          {...form.register('email')}
                          placeholder="contact@quantana.in"
                        />
                        {form.formState.errors.email && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.email.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone *</Label>
                        <Input
                          id="phone"
                          {...form.register('phone')}
                          placeholder="+91 9876543210"
                        />
                        {form.formState.errors.phone && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.phone.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="website">Website</Label>
                        <Input
                          id="website"
                          {...form.register('website')}
                          placeholder="https://quantana.in"
                        />
                        {form.formState.errors.website && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.website.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="established_year">Established Year *</Label>
                        <Input
                          id="established_year"
                          {...form.register('established_year')}
                          placeholder="2020"
                        />
                        {form.formState.errors.established_year && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.established_year.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Company Description *</Label>
                      <Textarea
                        id="description"
                        {...form.register('description')}
                        placeholder="Brief description of your company's services and expertise"
                        rows={4}
                      />
                      {form.formState.errors.description && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.description.message}
                        </p>
                      )}
                    </div>

                    <Separator />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="address">Address *</Label>
                        <Textarea
                          id="address"
                          {...form.register('address')}
                          placeholder="Complete address"
                          rows={3}
                        />
                        {form.formState.errors.address && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.address.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="city">City *</Label>
                            <Input
                              id="city"
                              {...form.register('city')}
                              placeholder="Mumbai"
                            />
                            {form.formState.errors.city && (
                              <p className="text-sm text-destructive">
                                {form.formState.errors.city.message}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="state">State *</Label>
                            <Input
                              id="state"
                              {...form.register('state')}
                              placeholder="Maharashtra"
                            />
                            {form.formState.errors.state && (
                              <p className="text-sm text-destructive">
                                {form.formState.errors.state.message}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="postal_code">Postal Code *</Label>
                            <Input
                              id="postal_code"
                              {...form.register('postal_code')}
                              placeholder="400001"
                            />
                            {form.formState.errors.postal_code && (
                              <p className="text-sm text-destructive">
                                {form.formState.errors.postal_code.message}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="country">Country *</Label>
                            <Input
                              id="country"
                              {...form.register('country')}
                              placeholder="India"
                            />
                            {form.formState.errors.country && (
                              <p className="text-sm text-destructive">
                                {form.formState.errors.country.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="employee_count">Employee Count *</Label>
                        <Input
                          id="employee_count"
                          {...form.register('employee_count')}
                          placeholder="50"
                        />
                        {form.formState.errors.employee_count && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors.employee_count.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="annual_revenue">Annual Revenue (Optional)</Label>
                        <Input
                          id="annual_revenue"
                          {...form.register('annual_revenue')}
                          placeholder="₹1 Crore"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="capabilities" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Certifications */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Award className="h-5 w-5" />
                        Certifications
                      </CardTitle>
                      <CardDescription>
                        Add your company certifications
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newCertification}
                          onChange={(e) => setNewCertification(e.target.value)}
                          placeholder="ISO 9001:2015"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCertification())}
                        />
                        <Button type="button" size="icon" onClick={addCertification}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {certifications.map((cert, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <Badge variant="secondary">{cert}</Badge>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => removeCertification(index)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Capabilities */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Target className="h-5 w-5" />
                        Capabilities
                      </CardTitle>
                      <CardDescription>
                        Add your service capabilities
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newCapability}
                          onChange={(e) => setNewCapability(e.target.value)}
                          placeholder="Web Development"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCapability())}
                        />
                        <Button type="button" size="icon" onClick={addCapability}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {capabilities.map((capability, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <Badge variant="secondary">{capability}</Badge>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => removeCapability(index)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Tech Stack */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Code className="h-5 w-5" />
                        Tech Stack
                      </CardTitle>
                      <CardDescription>
                        Add your technology expertise
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newTech}
                          onChange={(e) => setNewTech(e.target.value)}
                          placeholder="React.js"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTech())}
                        />
                        <Button type="button" size="icon" onClick={addTech}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {techStack.map((tech, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <Badge variant="secondary">{tech}</Badge>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => removeTech(index)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="financial" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5" />
                      Financial Limits
                    </CardTitle>
                    <CardDescription>
                      Define your financial capacity and limits for tender qualification
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="max_project_value">Max Project Value (₹)</Label>
                        <Input
                          id="max_project_value"
                          value={financialLimits.max_project_value}
                          onChange={(e) => setFinancialLimits({
                            ...financialLimits,
                            max_project_value: e.target.value
                          })}
                          placeholder="1,00,00,000"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="max_bid_security">Max Bid Security (₹)</Label>
                        <Input
                          id="max_bid_security"
                          value={financialLimits.max_bid_security}
                          onChange={(e) => setFinancialLimits({
                            ...financialLimits,
                            max_bid_security: e.target.value
                          })}
                          placeholder="10,00,000"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="credit_terms_limit">Credit Terms Limit (Days)</Label>
                        <Input
                          id="credit_terms_limit"
                          value={financialLimits.credit_terms_limit}
                          onChange={(e) => setFinancialLimits({
                            ...financialLimits,
                            credit_terms_limit: e.target.value
                          })}
                          placeholder="90"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="preferences" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Shield className="h-5 w-5" />
                        Risk Preferences
                      </CardTitle>
                      <CardDescription>
                        Define your risk tolerance for tender evaluation
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="max_penalty_percentage">Max Penalty Percentage (%)</Label>
                          <Input
                            id="max_penalty_percentage"
                            value={riskPreferences.max_penalty_percentage}
                            onChange={(e) => setRiskPreferences({
                              ...riskPreferences,
                              max_penalty_percentage: e.target.value
                            })}
                            placeholder="10"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="min_advance_payment">Min Advance Payment (%)</Label>
                          <Input
                            id="min_advance_payment"
                            value={riskPreferences.min_advance_payment}
                            onChange={(e) => setRiskPreferences({
                              ...riskPreferences,
                              min_advance_payment: e.target.value
                            })}
                            placeholder="20"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Preferred Industries
                      </CardTitle>
                      <CardDescription>
                        Add industries you prefer to work with
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-2">
                        <Input
                          value={newIndustry}
                          onChange={(e) => setNewIndustry(e.target.value)}
                          placeholder="Healthcare"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addIndustry())}
                        />
                        <Button type="button" size="icon" onClick={addIndustry}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {riskPreferences.preferred_industries.map((industry, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <Badge variant="secondary">{industry}</Badge>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => removeIndustry(index)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Save Button - Fixed at bottom */}
              <div className="flex justify-end pt-6">
                <Button 
                  type="submit" 
                  size="lg"
                  disabled={saving}
                  className="min-w-32"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </Button>
              </div>
            </form>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default CompanyDetails;