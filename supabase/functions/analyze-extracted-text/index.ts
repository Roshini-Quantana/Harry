import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('=== AI ANALYSIS OF EXTRACTED TEXT START ===')
    
    const { extractedText, tenderTitle, estimatedValue } = await req.json()
    
    console.log('Received data for analysis:')
    console.log('- Tender Title:', tenderTitle)
    console.log('- Estimated Value:', estimatedValue)
    console.log('- Extracted Text Length:', extractedText?.length || 0)
    console.log('- Text Preview:', extractedText?.slice(0, 500) || 'No text')
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    if (!extractedText || extractedText.length < 50) {
      console.log('Insufficient text for analysis')
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Insufficient text extracted for analysis'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      )
    }

    console.log('Starting comprehensive AI analysis...')

    // Comprehensive AI analysis prompt
    const analysisPrompt = `You are an expert tender analyst. Analyze this extracted text from a tender document and provide comprehensive insights.

EXTRACTED TEXT FROM TENDER DOCUMENT:
"${extractedText}"

ADDITIONAL CONTEXT:
- Tender Title: ${tenderTitle || 'Not provided'}
- Estimated Value: ${estimatedValue || 'Not provided'}

ANALYSIS REQUIREMENTS:
Perform a complete analysis and return ONLY valid JSON with this exact structure:

{
  "eligibilityAnalysis": {
    "status": "eligible" | "needs_review" | "not_eligible",
    "score": 0-100,
    "checks": [
      {
        "criterion": "specific requirement",
        "status": "pass" | "warning" | "fail",
        "details": "explanation"
      }
    ],
    "missingRequirements": ["list of missing requirements"],
    "recommendations": ["specific recommendations"]
  },
  "riskAssessment": {
    "level": "low" | "medium" | "high",
    "score": 0-100,
    "factors": ["specific risk factors identified"],
    "financialRisks": ["financial risk factors"],
    "technicalRisks": ["technical risk factors"],
    "timelineRisks": ["timeline risk factors"],
    "mitigationStrategies": ["risk mitigation suggestions"]
  },
  "projectDetails": {
    "title": "extracted project title",
    "issuer": "issuing organization",
    "category": "project category",
    "scope": "project scope description",
    "deliverables": ["key deliverables"],
    "timeline": "project duration",
    "deadline": "submission deadline if found",
    "estimatedValue": "project value if found in text",
    "location": "project location if mentioned"
  },
  "technicalRequirements": {
    "specifications": ["technical specifications"],
    "technologies": ["required technologies"],
    "standards": ["compliance standards"],
    "experience": ["experience requirements"],
    "certifications": ["required certifications"]
  },
  "financialTerms": {
    "emdAmount": "EMD/bid security amount",
    "performanceGuarantee": "performance guarantee details",
    "retentionMoney": "retention money details",
    "paymentTerms": ["payment terms"],
    "penaltyClauses": ["penalty clauses if any"]
  },
  "recommendation": {
    "decision": "go" | "conditional" | "no_go",
    "confidence": 0-100,
    "reasoning": "detailed reasoning for recommendation",
    "conditions": ["conditions if decision is conditional"],
    "nextSteps": ["recommended next steps"]
  },
  "extractedKeyInfo": {
    "organizationNames": ["organizations mentioned"],
    "contactInfo": ["contact details found"],
    "importantDates": ["important dates found"],
    "keyNumbers": ["important numbers/amounts found"],
    "technicalTerms": ["technical terms identified"]
  }
}

IMPORTANT GUIDELINES:
1. Base your analysis ONLY on the extracted text provided
2. Be specific and accurate
3. If information is not clearly stated in the text, indicate it as "Not found in document"
4. ELIGIBILITY ANALYSIS:
   - eligibilityAnalysis.status should be "needs_review" by default
   - Only mark as "eligible" if requirements are clearly stated and seem standard
   - Only mark as "not_eligible" if there are EXPLICIT disqualifying factors
5. RISK ASSESSMENT:
   - Assess risk based on project complexity, timeline, penalties, and requirements
   - Use "low", "medium", or "high" based on actual content analysis
6. RECOMMENDATION:
   - Use "conditional" for most cases requiring further company-specific analysis
   - Use "go" only for very straightforward opportunities
   - Use "no_go" only for clearly problematic tenders

Return ONLY the JSON object, no additional text or formatting.`

    console.log('Sending request to OpenAI...')

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an expert tender document analyst. Analyze extracted text from tender documents and provide comprehensive, structured insights in JSON format. Be precise and base analysis only on the provided text.'
          },
          {
            role: 'user',
            content: analysisPrompt
          }
        ],
        temperature: 0.1,
        max_tokens: 4000,
      }),
    })

    const data = await response.json()
    
    if (!response.ok) {
      console.error('OpenAI API error:', data)
      throw new Error(data.error?.message || 'OpenAI API error')
    }

    const analysisResult = data.choices[0].message.content
    console.log('=== RAW OPENAI RESPONSE ===')
    console.log(analysisResult)
    console.log('=== END RAW RESPONSE ===')
    
    let analysisData
    let eligibilityStatus = 'needs_review'  // Will be determined by company-tender matching
    let riskLevel = 'medium'                // Will be determined by AI analysis
    let recommendationDecision = 'conditional' // Will be determined by AI analysis
    
    try {
      // Clean and parse the JSON response
      let cleanedResult = analysisResult.trim()
      cleanedResult = cleanedResult.replace(/^```json\s*/, '').replace(/\s*```$/, '')
      cleanedResult = cleanedResult.replace(/^```\s*/, '').replace(/\s*```$/, '')
      
      const jsonMatch = cleanedResult.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        cleanedResult = jsonMatch[0]
      }
      
      analysisData = JSON.parse(cleanedResult)
      console.log('=== PARSED ANALYSIS DATA ===')
      console.log(JSON.stringify(analysisData, null, 2))
      
      // Extract key decisions from analysis
      if (analysisData.eligibilityAnalysis?.status) {
        eligibilityStatus = analysisData.eligibilityAnalysis.status
      }
      if (analysisData.riskAssessment?.level) {
        riskLevel = analysisData.riskAssessment.level
      }
      if (analysisData.recommendation?.decision) {
        recommendationDecision = analysisData.recommendation.decision
      }
      
      console.log('=== EXTRACTED DECISIONS ===')
      console.log('Eligibility:', eligibilityStatus)
      console.log('Risk Level:', riskLevel)
      console.log('Recommendation:', recommendationDecision)
      
    } catch (parseError) {
      console.error('Failed to parse AI analysis:', parseError)
      console.log('Attempting to extract basic info from raw response...')
      
      // Try to extract basic information even if JSON parsing fails
      const text = analysisResult.toLowerCase()

      // More optimistic parsing - look for explicit negative indicators
      if (text.includes('not eligible') || text.includes('ineligible') || text.includes('does not meet')) {
        eligibilityStatus = 'not_eligible'
      } else if (text.includes('partially eligible') || text.includes('needs review') || text.includes('conditional')) {
        eligibilityStatus = 'needs_review'
      } else if (text.includes('eligible') || text.includes('meets requirements') || text.includes('qualified')) {
        eligibilityStatus = 'eligible'
      }
      // Default remains 'eligible' if no clear indicators

      // More optimistic risk assessment
      if (text.includes('high risk') || text.includes('significant risk') || text.includes('major concerns')) {
        riskLevel = 'high'
      } else if (text.includes('medium risk') || text.includes('moderate risk') || text.includes('some concerns')) {
        riskLevel = 'medium'
      } else if (text.includes('low risk') || text.includes('minimal risk') || text.includes('manageable')) {
        riskLevel = 'low'
      }
      // Default remains 'low' if no clear indicators

      // More optimistic recommendation
      if (text.includes('not recommend') || text.includes('avoid') || text.includes('do not proceed')) {
        recommendationDecision = 'no_go'
      } else if (text.includes('conditional') || text.includes('proceed with caution') || text.includes('needs review')) {
        recommendationDecision = 'conditional'
      } else if (text.includes('recommend') || text.includes('proceed') || text.includes('suitable')) {
        recommendationDecision = 'go'
      }
      // Default remains 'go' if no clear indicators
      
      analysisData = {
        rawAnalysis: analysisResult,
        parseError: parseError.message,
        extractedDecisions: {
          eligibility: eligibilityStatus,
          risk: riskLevel,
          recommendation: recommendationDecision
        }
      }
    }

    console.log('=== AI ANALYSIS COMPLETE ===')
    console.log('Final Analysis Summary:')
    console.log('- Eligibility Status:', eligibilityStatus)
    console.log('- Risk Level:', riskLevel)
    console.log('- Recommendation:', recommendationDecision)
    console.log('- Analysis Data Keys:', Object.keys(analysisData))

    return new Response(
      JSON.stringify({ 
        success: true,
        analysis: analysisData,
        eligibilityStatus: eligibilityStatus,
        riskLevel: riskLevel,
        recommendation: recommendationDecision,
        message: 'AI analysis of extracted text completed successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error) {
    console.error('Error in analyze-extracted-text function:', error)
    console.log('=== ANALYSIS ERROR ===')
    console.log('Error details:', error.message)
    
    return new Response(
      JSON.stringify({ 
        success: false,
        error: `AI analysis failed: ${error.message}`,
        details: error.stack
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})