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
    const { tenderId, tenderData, companyCapabilities } = await req.json()
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Assess risk with OpenAI
    const riskPrompt = `
    You are an expert risk analyst. Perform a comprehensive risk assessment for this tender opportunity.
    
    TENDER DETAILS:
    ${JSON.stringify(tenderData, null, 2)}
    
    COMPANY CAPABILITIES:
    ${JSON.stringify(companyCapabilities, null, 2)}
    
    Analyze these risk categories:
    1. TECHNICAL RISK - Project complexity vs company capabilities
    2. FINANCIAL RISK - Budget, payment terms, financial exposure
    3. TIMELINE RISK - Delivery schedule feasibility and penalties
    4. OPERATIONAL RISK - Resource availability and capacity constraints
    5. COMPLIANCE RISK - Regulatory and legal requirements
    6. MARKET RISK - Competition and market conditions
    
    Return ONLY valid JSON:
    {
      "overallRisk": "low" | "medium" | "high" | "critical",
      "riskScore": 0-100,
      "technicalRisk": {
        "level": "low" | "medium" | "high" | "critical",
        "score": 0-100,
        "factors": ["specific risk factors"],
        "mitigation": ["mitigation strategies"]
      },
      "financialRisk": {
        "level": "low" | "medium" | "high" | "critical", 
        "score": 0-100,
        "factors": ["specific risk factors"],
        "mitigation": ["mitigation strategies"]
      },
      "timelineRisk": {
        "level": "low" | "medium" | "high" | "critical",
        "score": 0-100,
        "factors": ["specific risk factors"],
        "mitigation": ["mitigation strategies"]
      },
      "operationalRisk": {
        "level": "low" | "medium" | "high" | "critical",
        "score": 0-100,
        "factors": ["specific risk factors"],
        "mitigation": ["mitigation strategies"]
      },
      "complianceRisk": {
        "level": "low" | "medium" | "high" | "critical",
        "score": 0-100,
        "factors": ["specific risk factors"],
        "mitigation": ["mitigation strategies"]
      },
      "topRisks": [
        {
          "risk": "risk description",
          "impact": "high" | "medium" | "low",
          "probability": 0-100,
          "mitigation": "mitigation strategy"
        }
      ],
      "recommendation": "proceed" | "proceed_with_caution" | "reconsider" | "avoid",
      "strategicAdvice": "comprehensive strategic recommendation"
    }
    
    Base your assessment on the actual tender and company data provided.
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
            content: 'You are an expert risk analyst specializing in tender and procurement risk assessment. Provide comprehensive, actionable risk evaluations.'
          },
          {
            role: 'user',
            content: riskPrompt
          }
        ],
        temperature: 0.2,
      }),
    })

    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'OpenAI API error')
    }

    const riskResult = data.choices[0].message.content
    let riskData
    
    try {
      riskData = JSON.parse(riskResult)
    } catch {
      // If JSON parsing fails, store as text
      riskData = { rawAssessment: riskResult }
    }

    // Update tender with risk assessment
    const { error: updateError } = await supabase
      .from('tenders')
      .update({ 
        risk_level: riskData.overallRisk || 'medium',
        recommendation: riskData.recommendation || 'proceed_with_caution',
        updated_at: new Date().toISOString()
      })
      .eq('id', tenderId)

    if (updateError) {
      throw new Error(`Failed to update tender: ${updateError.message}`)
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        riskAssessment: riskData,
        message: 'Risk assessment completed successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('Error in assess-risk function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})