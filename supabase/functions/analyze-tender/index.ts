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
    const { tenderId, documentContent } = await req.json()
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Analyze tender document with OpenAI
    const analysisPrompt = `
    Analyze this tender document and provide detailed insights:
    
    Document Content: ${documentContent}
    
    Please provide analysis in the following format:
    1. Key Requirements: List main technical and business requirements
    2. Scope of Work: Summarize the project scope
    3. Deliverables: Identify key deliverables
    4. Timeline: Extract important dates and milestones
    5. Budget Constraints: Identify any budget information
    6. Evaluation Criteria: List how proposals will be evaluated
    7. Risks: Identify potential risks and challenges
    8. Opportunities: Highlight key opportunities
    
    Format the response as JSON with these keys: keyRequirements, scopeOfWork, deliverables, timeline, budgetConstraints, evaluationCriteria, risks, opportunities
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
            content: 'You are an expert tender analyst. Analyze documents and provide structured insights in JSON format.'
          },
          {
            role: 'user',
            content: analysisPrompt
          }
        ],
        temperature: 0.3,
      }),
    })

    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'OpenAI API error')
    }

    const analysisResult = data.choices[0].message.content
    let analysisData
    
    try {
      analysisData = JSON.parse(analysisResult)
    } catch {
      // If JSON parsing fails, store as text
      analysisData = { rawAnalysis: analysisResult }
    }

    // Update tender with analysis data
    const { error: updateError } = await supabase
      .from('tenders')
      .update({ 
        analysis_data: analysisData,
        status: 'analyzed',
        updated_at: new Date().toISOString()
      })
      .eq('id', tenderId)

    if (updateError) {
      throw new Error(`Failed to update tender: ${updateError.message}`)
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        analysis: analysisData,
        message: 'Tender analysis completed successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('Error in analyze-tender function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})