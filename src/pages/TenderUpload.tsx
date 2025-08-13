import React, { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/layout/Header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Upload, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';

interface UploadProgress {
  progress: number;
  status: 'idle' | 'uploading' | 'processing' | 'completed' | 'error';
  message: string;
}

export default function TenderUpload() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    submissionDeadline: '',
    estimatedValue: ''
  });
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({
    progress: 0,
    status: 'idle',
    message: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        toast({
          title: "Invalid file type",
          description: "Please select a PDF file.",
          variant: "destructive"
        });
        return;
      }
      
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        toast({
          title: "File too large",
          description: "Please select a file smaller than 10MB.",
          variant: "destructive"
        });
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const uploadFile = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${user?.id}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('tender-documents')
      .upload(filePath, file);

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    const { data: { publicUrl } } = supabase.storage
      .from('tender-documents')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const processFile = async (fileUrl: string, fileName: string, fileSize: number) => {
    try {
      setUploadProgress({
        progress: 30,
        status: 'processing',
        message: 'Extracting text from document...'
      });

      // Extract text from PDF using the edge function
      const formData = new FormData();
      formData.append('file', selectedFile!);
      
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token;
      
      const extractResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-pdf-text`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData
      });
      
      if (!extractResponse.ok) {
        // Handle 403 authentication errors specifically
        if (extractResponse.status === 403) {
          const errorData = await extractResponse.json();
          if (errorData.message && errorData.message.includes('User from sub claim in JWT does not exist')) {
            await supabase.auth.signOut();
            toast({
              title: "Session expired",
              description: "Please log in again to continue.",
              variant: "destructive"
            });
            navigate('/auth');
            return;
          }
        }
        
        const errorData = await extractResponse.json();
        throw new Error(`Text extraction failed: ${errorData.error || 'Unknown error'}`);
      }
      
      const extractionResult = await extractResponse.json();

      if (!extractionResult.success) {
        throw new Error(`Text extraction failed: ${extractionResult.error}`);
      }

      const extractedText = extractionResult.extractedText || extractionResult.fullExtractedText || extractionResult.textSample || '';
      const metadata = extractionResult.extractionMetadata || {};
      const analysisData = extractionResult.analysis || {};

      // Console logging for extracted text
      console.log('=== PDF EXTRACTION RESULTS ===');
      console.log('Extracted text length:', extractedText.length);
      console.log('Extracted text preview (first 500 chars):', extractedText.slice(0, 500));
      console.log('=== FULL EXTRACTED TEXT START ===');
      console.log(extractedText);
      console.log('=== FULL EXTRACTED TEXT END ===');
      console.log('Extraction metadata:', metadata);
      console.log('Analysis data:', analysisData);
      console.log('=== EXTRACTION COMPLETE ===');

      setUploadProgress({
        progress: 50,
        status: 'processing',
        message: 'Analyzing extracted text with AI...'
      });

      // Now analyze the extracted text with AI
      let aiAnalysisData = {};
      let eligibilityStatus = 'needs_review'; // Will be determined by company-tender matching
      let riskLevel = 'medium';               // Will be determined by AI analysis
      let recommendation = 'conditional';    // Will be determined by AI analysis

      if (extractedText && extractedText.length > 100) {
        try {
          setUploadProgress({
            progress: 60,
            status: 'processing',
            message: 'Running AI eligibility analysis...'
          });

          // Call AI analysis function with extracted text
          const { data: session } = await supabase.auth.getSession();
          const token = session?.session?.access_token;

          const analysisResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyze-extracted-text`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              extractedText: extractedText,
              tenderTitle: formData.title,
              estimatedValue: formData.estimatedValue ? parseFloat(formData.estimatedValue) : null
            })
          });

          if (analysisResponse.ok) {
            const analysisResult = await analysisResponse.json();
            console.log('=== RAW AI ANALYSIS RESPONSE ===');
            console.log('Full response:', analysisResult);
            console.log('Success:', analysisResult.success);
            console.log('Raw eligibilityStatus:', analysisResult.eligibilityStatus);
            console.log('Raw riskLevel:', analysisResult.riskLevel);
            console.log('Raw recommendation:', analysisResult.recommendation);

            if (analysisResult.success) {
              aiAnalysisData = analysisResult.analysis || {};

              // Only override defaults if AI provides explicit values
              if (analysisResult.eligibilityStatus && analysisResult.eligibilityStatus !== 'undefined') {
                eligibilityStatus = analysisResult.eligibilityStatus;
              }
              if (analysisResult.riskLevel && analysisResult.riskLevel !== 'undefined') {
                riskLevel = analysisResult.riskLevel;
              }
              if (analysisResult.recommendation && analysisResult.recommendation !== 'undefined') {
                recommendation = analysisResult.recommendation;
              }

              console.log('=== FINAL AI ANALYSIS RESULTS ===');
              console.log('Final Eligibility Status:', eligibilityStatus);
              console.log('Final Risk Level:', riskLevel);
              console.log('Final Recommendation:', recommendation);
              console.log('Analysis Data Keys:', Object.keys(aiAnalysisData));
              console.log('=== AI ANALYSIS COMPLETE ===');
            } else {
              console.log('AI Analysis failed:', analysisResult.error);
            }
          } else if (analysisResponse.status === 403) {
            const errorData = await analysisResponse.json();
            if (errorData.message && errorData.message.includes('User from sub claim in JWT does not exist')) {
              await supabase.auth.signOut();
              toast({
                title: "Session expired",
                description: "Please log in again to continue.",
                variant: "destructive"
              });
              navigate('/auth');
              return;
            }
          }
        } catch (aiError) {
          console.error('=== AI ANALYSIS ERROR ===');
          console.error('Error details:', aiError);
          console.log('Using default values - Eligible: eligible, Risk: low, Recommendation: go');
          console.log('=== AI ANALYSIS ERROR END ===');
          // Continue with optimistic default values if AI analysis fails
        }

        // Now perform detailed eligibility check with company profile
        try {
          setUploadProgress({
            progress: 70,
            status: 'processing',
            message: 'Checking eligibility against company profile...'
          });

          // Get company profile
          const { data: companyProfile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', currentUser.id)
            .single();

          if (!profileError && companyProfile) {
            // Extract tender requirements from the analysis data
            const tenderRequirements = [
              extractedText.substring(0, 2000), // First 2000 chars as requirements
              ...(aiAnalysisData.keyRequirements || []),
              ...(aiAnalysisData.technicalSpecs || [])
            ].filter(Boolean);

            const eligibilityResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-eligibility`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                tenderId: null, // Will be set after tender creation
                companyProfile: companyProfile,
                tenderRequirements: tenderRequirements
              })
            });

            if (eligibilityResponse.ok) {
              const eligibilityResult = await eligibilityResponse.json();
              if (eligibilityResult.success && eligibilityResult.eligibility) {
                // Update analysis data with detailed eligibility assessment
                aiAnalysisData.detailedEligibility = eligibilityResult.eligibility;

                // Update eligibility status based on detailed analysis
                if (eligibilityResult.eligibility.status) {
                  eligibilityStatus = eligibilityResult.eligibility.status === 'partially_eligible'
                    ? 'needs_review'
                    : eligibilityResult.eligibility.status;
                }

                console.log('=== DETAILED ELIGIBILITY RESULTS ===');
                console.log('Detailed Eligibility:', eligibilityResult.eligibility);
                console.log('Updated Status:', eligibilityStatus);
                console.log('=== ELIGIBILITY CHECK COMPLETE ===');
              }
            }
          } else {
            console.log('No company profile found, skipping detailed eligibility check');
          }
        } catch (eligibilityError) {
          console.error('Eligibility check error:', eligibilityError);
          // Continue with basic analysis if detailed check fails
        }
      }

      setUploadProgress({
        progress: 80,
        status: 'processing',
        message: 'Saving tender with analysis results...'
      });
      return {
        extractedText,
        metadata,
        analysisData: { ...analysisData, ...aiAnalysisData },
        eligibilityStatus,
        riskLevel,
        recommendation
      };
    } catch (error) {
      console.error('Error processing file:', error);
      throw error;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile || !user) {
      toast({
        title: "Missing information",
        description: "Please select a file and ensure you're logged in.",
        variant: "destructive"
      });
      return;
    }

    if (!formData.title.trim()) {
      toast({
        title: "Missing title",
        description: "Please enter a title for the tender.",
        variant: "destructive"
      });
      return;
    }

    try {
      setUploadProgress({
        progress: 10,
        status: 'uploading',
        message: 'Uploading document...'
      });

      // Upload file
      const fileUrl = await uploadFile(selectedFile);

      // Process file
      const { extractedText, metadata, analysisData, eligibilityStatus, riskLevel, recommendation } = await processFile(
        fileUrl,
        selectedFile.name,
        selectedFile.size
      );

      setUploadProgress({
        progress: 90,
        status: 'processing',
        message: 'Saving tender information...'
      });

      // Get the current authenticated user to ensure we have the correct user_id
      const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !currentUser) {
        // Sign out user if authentication fails
        await supabase.auth.signOut();
        toast({
          title: "Session expired",
          description: "Please log in again to continue.",
          variant: "destructive"
        });
        navigate('/auth');
        return;
      }
      // Save tender to database
      const { data: tender, error: dbError } = await supabase
        .from('tenders')
        .insert({
          user_id: currentUser.id,
          title: formData.title,
          description: formData.description,
          document_url: fileUrl,
          file_name: selectedFile.name,
          file_size: selectedFile.size,
          submission_deadline: formData.submissionDeadline || null,
          estimated_value: formData.estimatedValue ? parseFloat(formData.estimatedValue) : null,
          extracted_text: extractedText,
          extraction_metadata: metadata,
          analysis_data: analysisData,
          status: 'completed',
          eligibility_status: eligibilityStatus,
          risk_level: riskLevel,
          recommendation: recommendation
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      console.log('=== TENDER SAVED TO DATABASE ===');
      console.log('Tender ID:', tender.id);
      console.log('Extracted text length:', extractedText.length);
      console.log('Has extracted text:', !!extractedText);
      console.log('FINAL DATABASE VALUES:');
      console.log('- eligibility_status:', eligibilityStatus);
      console.log('- risk_level:', riskLevel);
      console.log('- recommendation:', recommendation);
      console.log('- status:', 'completed');
      console.log('=== DATABASE SAVE COMPLETE ===');

      setUploadProgress({
        progress: 100,
        status: 'completed',
        message: 'Tender uploaded and analyzed successfully!'
      });

      toast({
        title: "Success!",
        description: "Tender has been uploaded and analyzed successfully.",
      });

      // Navigate to analysis page after a short delay
      setTimeout(() => {
        navigate(`/tender-analysis/${tender.id}`);
      }, 1500);

    } catch (error) {
      console.error('Error processing file:', error);
      setUploadProgress({
        progress: 0,
        status: 'error',
        message: error instanceof Error ? error.message : 'An unexpected error occurred'
      });
      
      toast({
        title: "Error processing file",
        description: error instanceof Error ? error.message : 'An unexpected error occurred',
        variant: "destructive"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      submissionDeadline: '',
      estimatedValue: ''
    });
    setSelectedFile(null);
    setUploadProgress({
      progress: 0,
      status: 'idle',
      message: ''
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Upload Tender Document</h1>
          <p className="text-gray-600">
            Upload a tender document to analyze eligibility, assess risks, and get recommendations.
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Tender Information</CardTitle>
            <CardDescription>
              Provide basic information about the tender opportunity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="title">Tender Title *</Label>
                  <Input
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="Enter tender title"
                    required
                    disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="estimatedValue">Estimated Value</Label>
                  <Input
                    id="estimatedValue"
                    name="estimatedValue"
                    type="number"
                    value={formData.estimatedValue}
                    onChange={handleInputChange}
                    placeholder="Enter estimated value"
                    disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Brief description of the tender"
                  rows={3}
                  disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="submissionDeadline">Submission Deadline</Label>
                <Input
                  id="submissionDeadline"
                  name="submissionDeadline"
                  type="datetime-local"
                  value={formData.submissionDeadline}
                  onChange={handleInputChange}
                  disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="document">Tender Document *</Label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                  <input
                    ref={fileInputRef}
                    id="document"
                    type="file"
                    accept=".pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                  />
                  
                  {selectedFile ? (
                    <div className="flex items-center justify-center space-x-2">
                      <FileText className="h-8 w-8 text-blue-500" />
                      <div className="text-left">
                        <p className="font-medium text-gray-900">{selectedFile.name}</p>
                        <p className="text-sm text-gray-500">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2">
                        Click to upload or drag and drop
                      </p>
                      <p className="text-sm text-gray-500">
                        PDF files only, up to 10MB
                      </p>
                    </div>
                  )}
                  
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                  >
                    {selectedFile ? 'Change File' : 'Select File'}
                  </Button>
                </div>
              </div>

              {uploadProgress.status !== 'idle' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">
                      {uploadProgress.message}
                    </span>
                    <span className="text-sm text-gray-500">
                      {uploadProgress.progress}%
                    </span>
                  </div>
                  <Progress value={uploadProgress.progress} className="w-full" />
                  
                  {uploadProgress.status === 'error' && (
                    <div className="flex items-center space-x-2 text-red-600">
                      <AlertCircle className="h-4 w-4" />
                      <span className="text-sm">{uploadProgress.message}</span>
                    </div>
                  )}
                  
                  {uploadProgress.status === 'completed' && (
                    <div className="flex items-center space-x-2 text-green-600">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm">{uploadProgress.message}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex space-x-4">
                <Button
                  type="submit"
                  disabled={!selectedFile || !formData.title.trim() || uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                  className="flex-1"
                >
                  {uploadProgress.status === 'uploading' || uploadProgress.status === 'processing' 
                    ? 'Processing...' 
                    : 'Upload and Analyze'
                  }
                </Button>
                
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={uploadProgress.status === 'uploading' || uploadProgress.status === 'processing'}
                >
                  Reset
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}