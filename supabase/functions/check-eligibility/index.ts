import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { tenderId, companyProfile, tenderRequirements } = await req.json()
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Check eligibility with OpenAI
    const eligibilityPrompt = `
    You are an expert procurement analyst. Assess this company's eligibility for the tender opportunity.
    
    COMPANY PROFILE:
    ${JSON.stringify(companyProfile, null, 2)}
    
    TENDER REQUIREMENTS:
    ${Array.isArray(tenderRequirements) ? tenderRequirements.join('\n') : tenderRequirements}
    
    Evaluate the company against these criteria:
    1. Technical Capabilities - Match between company skills and tender requirements
    2. Experience - Relevant project experience and track record
    3. Financial Capacity - Ability to handle project size and financial requirements
    4. Certifications - Required certifications and compliance standards
    5. Legal Standing - Company registration and legal compliance
    6. Resource Availability - Team size and capacity to deliver
    
    Return ONLY valid JSON:
    {
      "status": "eligible" | "partially_eligible" | "not_eligible",
      "confidenceScore": 0-100,
      "technicalCapabilities": {
        "score": 0-100,
        "assessment": "detailed assessment",
        "gaps": ["list of gaps if any"]
      },
      "experience": {
        "score": 0-100,
        "assessment": "detailed assessment",
        "relevantProjects": ["list if available"]
      },
      "financialCapacity": {
        "score": 0-100,
        "assessment": "detailed assessment",
        "concerns": ["list of concerns if any"]
      },
      "certifications": {
        "score": 0-100,
        "assessment": "detailed assessment",
        "missing": ["list of missing certifications"]
      },
      "overallAssessment": "comprehensive summary",
      "recommendations": ["specific recommendations for improvement"]
    }
    
    Base your assessment on the actual company profile data provided.
    `

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-2025-04-14',
        messages: [
          {
            role: 'system',
            content: 'You are an expert procurement analyst specializing in vendor eligibility assessment. Provide thorough, objective evaluations.'
          },
          {
            role: 'user',
            content: eligibilityPrompt
          }
        ],
        temperature: 0.2,
      }),
    })

    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'OpenAI API error')
    }

    const eligibilityResult = data.choices[0].message.content
    let eligibilityData
    
    try {
      eligibilityData = JSON.parse(eligibilityResult)
    } catch {
      // If JSON parsing fails, store as text
      eligibilityData = { rawAssessment: eligibilityResult }
    }

    // Update tender with eligibility assessment (only if tenderId is provided)
    if (tenderId) {
      // First get the existing analysis data
      const { data: existingTender, error: fetchError } = await supabase
        .from('tenders')
        .select('analysis_data')
        .eq('id', tenderId)
        .single()

      if (fetchError) {
        throw new Error(`Failed to fetch existing tender: ${fetchError.message}`)
      }

      // Merge with existing analysis data
      const updatedAnalysisData = {
        ...(existingTender.analysis_data || {}),
        detailedEligibility: eligibilityData
      }

      const { error: updateError } = await supabase
        .from('tenders')
        .update({
          eligibility_status: eligibilityData.status || 'unknown',
          analysis_data: updatedAnalysisData,
          updated_at: new Date().toISOString()
        })
        .eq('id', tenderId)

      if (updateError) {
        throw new Error(`Failed to update tender: ${updateError.message}`)
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        eligibility: eligibilityData,
        message: 'Eligibility assessment completed successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('Error in check-eligibility function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})