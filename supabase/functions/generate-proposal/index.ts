/// <reference types="./types.d.ts" />
// @ts-ignore
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
// @ts-ignore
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
    const { tenderId, companyProfile } = await req.json()
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get tender data with extracted text and analysis
    const { data: tenderData, error: tenderError } = await supabase
      .from('tenders')
      .select('*')
      .eq('id', tenderId)
      .single()

    if (tenderError || !tenderData) {
      throw new Error('Tender not found')
    }

    // Extract structured analysis data for better proposal alignment
    const analysisData = tenderData.analysis_data || {};
    const eligibilityAnalysis = analysisData.detailedEligibility || {};
    const technicalRequirements = analysisData.technicalRequirements || {};
    const projectDetails = analysisData.projectDetails || {};
    const financialTerms = analysisData.financialTerms || {};
    const riskAssessment = analysisData.riskAssessment || {};

    // Create comprehensive proposal generation prompt
    const proposalPrompt = `
    You are an expert proposal writer specializing in comprehensive RFP responses. Generate a detailed, professional proposal that STRICTLY ALIGNS with the tender analysis findings and requirements.

    TENDER INFORMATION:
    Title: ${tenderData.title}
    Description: ${tenderData.description || 'Not provided'}
    Estimated Value: ${tenderData.estimated_value ? `₹${(tenderData.estimated_value / 100000).toFixed(1)} Lakhs` : 'Not specified'}
    Submission Deadline: ${tenderData.submission_deadline || 'Not specified'}
    Eligibility Status: ${tenderData.eligibility_status || 'Unknown'}
    Risk Level: ${tenderData.risk_level || 'Unknown'}

    EXTRACTED TENDER TEXT (First 3000 characters):
    ${tenderData.extracted_text?.substring(0, 3000) || 'No extracted text available'}

    DETAILED TENDER ANALYSIS FINDINGS:

    1. PROJECT DETAILS:
    ${JSON.stringify(projectDetails, null, 2)}

    2. TECHNICAL REQUIREMENTS:
    ${JSON.stringify(technicalRequirements, null, 2)}

    3. FINANCIAL TERMS:
    ${JSON.stringify(financialTerms, null, 2)}

    4. ELIGIBILITY ANALYSIS:
    ${JSON.stringify(eligibilityAnalysis, null, 2)}

    5. RISK ASSESSMENT:
    ${JSON.stringify(riskAssessment, null, 2)}

    COMPANY PROFILE:
    ${JSON.stringify(companyProfile, null, 2)}

    Generate a comprehensive proposal with ALL the following sections. Return ONLY valid JSON:

    {
      "executiveSummary": "2-3 paragraph executive summary highlighting key value propositions and addressing specific tender requirements",
      "projectUnderstanding": "Detailed understanding based on analysis findings - reference specific requirements, deliverables, and scope from the analysis",

      "keyModules": {
        "discoveryAndPlanning": {
          "name": "Discovery & Planning",
          "description": "Initial project analysis and planning phase based on tender requirements",
          "deliverables": ["Requirements analysis", "Project charter", "Technical specifications", "Risk assessment"],
          "timeline": "2-4 weeks",
          "resources": ["Business analysts", "Project managers", "Technical leads"]
        },
        "mvpDevelopment": {
          "name": "MVP Development",
          "description": "Minimum viable product development addressing core tender requirements",
          "deliverables": ["Core functionality", "Basic UI/UX", "Initial testing", "Documentation"],
          "timeline": "8-12 weeks",
          "resources": ["Developers", "Designers", "QA engineers"]
        },
        "quoteComparisonAndAI": {
          "name": "Quote Comparison & AI Assistance",
          "description": "AI-powered comparison and recommendation engine if required by tender",
          "deliverables": ["AI models", "Comparison algorithms", "Recommendation system", "API integration"],
          "timeline": "6-8 weeks",
          "resources": ["AI/ML engineers", "Data scientists", "Backend developers"]
        },
        "policyManagementAndEngagement": {
          "name": "Policy Management & Engagement",
          "description": "Policy configuration and user engagement features",
          "deliverables": ["Policy engine", "User management", "Engagement tools", "Admin dashboard"],
          "timeline": "4-6 weeks",
          "resources": ["Backend developers", "Frontend developers", "UX designers"]
        },
        "expansionAndAutomation": {
          "name": "Expansion & Automation",
          "description": "Scalability and automation features for future growth",
          "deliverables": ["Auto-scaling", "Workflow automation", "Monitoring", "Performance optimization"],
          "timeline": "4-6 weeks",
          "resources": ["DevOps engineers", "Automation specialists", "Performance engineers"]
        }
      },

      "scopeAnalysis": {
        "requirements": ["List specific functional requirements from tender analysis"],
        "termsAndConditions": ["Project terms based on tender conditions"],
        "preRequisites": ["Client-side requirements and prerequisites"],
        "assumptions": ["Project assumptions based on analysis"],
        "exclusions": ["Out-of-scope items clearly defined"]
      },
      "projectTimeline": {
        "totalDuration": "duration considering projectDetails.timeline and riskAssessment.timelineRisks",
        "phases": [
          {
            "phase": "T1",
            "name": "Discovery & Planning",
            "duration": "2-4 weeks",
            "deliverables": ["Requirements analysis", "Project charter"],
            "resources": ["Business analysts", "Project managers"],
            "dependencies": ["Client requirements finalization"]
          },
          {
            "phase": "T2",
            "name": "MVP Development",
            "duration": "8-12 weeks",
            "deliverables": ["Core functionality", "Basic UI/UX"],
            "resources": ["Developers", "Designers"],
            "dependencies": ["T1 completion", "Technical specifications"]
          },
          {
            "phase": "T3",
            "name": "Advanced Features",
            "duration": "6-8 weeks",
            "deliverables": ["Advanced features", "Integrations"],
            "resources": ["Senior developers", "Integration specialists"],
            "dependencies": ["T2 completion"]
          },
          {
            "phase": "T4",
            "name": "Testing & Deployment",
            "duration": "3-4 weeks",
            "deliverables": ["Testing reports", "Deployment"],
            "resources": ["QA engineers", "DevOps"],
            "dependencies": ["T3 completion"]
          }
        ]
      },

      "projectMilestones": [
        {
          "id": "M1",
          "name": "Requirements Sign-off",
          "description": "Complete requirements analysis and client approval",
          "deliverables": ["Requirements document", "Technical specifications"],
          "timeline": "End of T1",
          "dependencies": ["Client requirements"],
          "successCriteria": ["Client approval", "Technical feasibility confirmed"]
        },
        {
          "id": "M2",
          "name": "MVP Completion",
          "description": "Core functionality delivered and tested",
          "deliverables": ["Working MVP", "Test results"],
          "timeline": "End of T2",
          "dependencies": ["M1 completion"],
          "successCriteria": ["All core features working", "Performance benchmarks met"]
        }
      ],

      "descriptionModules": [
        {
          "id": "tech-arch",
          "title": "Technical Architecture",
          "content": "Detailed technical architecture addressing tender requirements",
          "status": "generated",
          "wordCount": 500
        },
        {
          "id": "security",
          "title": "Security Implementation",
          "content": "Security measures and compliance addressing tender security requirements",
          "status": "generated",
          "wordCount": 400
        }
      ],

      "technologyStack": [
        {
          "category": "Frontend",
          "technologies": ["React", "TypeScript", "Tailwind CSS"],
          "justification": "Modern, scalable frontend technologies matching project requirements"
        },
        {
          "category": "Backend",
          "technologies": ["Node.js", "Express", "PostgreSQL"],
          "justification": "Robust backend stack for scalable applications"
        },
        {
          "category": "Cloud & Infrastructure",
          "technologies": ["AWS", "Docker", "Kubernetes"],
          "justification": "Enterprise-grade cloud infrastructure for reliability and scalability"
        }
      ],

      "podPricing": {
        "totalCost": "number based on estimated_value",
        "resources": [
          {
            "resource": "Project Manager",
            "role": "Project Management",
            "quantity": 1,
            "ratePerDay": 8000,
            "totalDays": 100,
            "totalCost": 800000,
            "description": "Overall project coordination and management"
          },
          {
            "resource": "Senior Developer",
            "role": "Development",
            "quantity": 2,
            "ratePerDay": 6000,
            "totalDays": 120,
            "totalCost": 1440000,
            "description": "Core development and technical implementation"
          }
        ],
        "summary": {
          "totalPersonDays": 220,
          "averageRate": 6500,
          "contingency": 10,
          "finalCost": "calculated based on resources and contingency"
        }
      },

      "ganttChart": {
        "tasks": [
          {
            "id": "task-1",
            "name": "Requirements Analysis",
            "startDate": "2024-01-01",
            "endDate": "2024-01-14",
            "duration": 14,
            "dependencies": [],
            "progress": 0,
            "assignee": "Business Analyst",
            "phase": "T1"
          }
        ],
        "totalDuration": "calculated from phases",
        "criticalPath": ["Requirements Analysis", "Core Development", "Testing"]
      },

      "teamComposition": {
        "projectManager": "Role description based on project complexity and requirements",
        "techLead": "Role description based on technicalRequirements.specifications",
        "developers": "number based on project scope and technicalRequirements",
        "designers": "number based on UI/UX requirements if mentioned in analysis",
        "qaEngineers": "number based on testing requirements and quality standards",
        "specialists": ["specialists needed for specific technicalRequirements.technologies or certifications"]
      },
      "timeline": {
        "totalDuration": "duration considering projectDetails.timeline and riskAssessment.timelineRisks",
        "phases": [
          {
            "name": "Phase name based on projectDetails.deliverables",
            "duration": "duration considering complexity and risks",
            "deliverables": ["specific deliverables from projectDetails.deliverables"]
          }
        ]
      },
      "pricing": {
        "totalCost": "cost based on estimated_value and financialTerms analysis (number)",
        "breakdown": [
          {
            "category": "category based on project requirements",
            "amount": "amount considering financialTerms and project scope (number)",
            "percentage": "percentage of total",
            "description": "description addressing specific requirements"
          }
        ]
      },
      "sections": [
        {
          "id": "understanding",
          "title": "Understanding Your Requirements",
          "content": "Address SPECIFIC requirements from projectDetails.deliverables, technicalRequirements.specifications, and scope. Reference exact requirements from analysis.",
          "status": "generated",
          "wordCount": 600
        },
        {
          "id": "approach",
          "title": "Our Technical Approach",
          "content": "Technical methodology addressing technicalRequirements.technologies, standards, and specifications. Show how company tech_stack matches required technologies.",
          "status": "generated",
          "wordCount": 800
        },
        {
          "id": "compliance",
          "title": "Compliance & Certifications",
          "content": "Address technicalRequirements.certifications and eligibilityAnalysis findings. Show how company certifications meet requirements.",
          "status": "generated",
          "wordCount": 400
        },
        {
          "id": "risk",
          "title": "Risk Mitigation Strategy",
          "content": "Address specific risks identified in riskAssessment. Show mitigation strategies for identified risk factors.",
          "status": "generated",
          "wordCount": 500
        }
      ]
    }

    CRITICAL ALIGNMENT REQUIREMENTS:
    1. MANDATORY: Address every item in projectDetails.deliverables specifically in keyModules
    2. MANDATORY: Match technicalRequirements.technologies with company tech_stack in technologyStack
    3. MANDATORY: Address technicalRequirements.certifications with company certifications in scopeAnalysis
    4. MANDATORY: Reference eligibilityAnalysis findings and show compliance in projectUnderstanding
    5. MANDATORY: Address riskAssessment.risks with specific mitigation strategies in descriptionModules
    6. MANDATORY: Use financialTerms data for realistic POD pricing (EMD, performance guarantee, etc.)
    7. MANDATORY: Timeline phases (T1, T2, T3, T4) must consider projectDetails.timeline and riskAssessment.timelineRisks
    8. MANDATORY: Team composition must match technicalRequirements.specifications
    9. MANDATORY: Reference specific requirements by quoting from analysis data in all sections
    10. MANDATORY: Show how company capabilities directly address identified gaps in eligibilityAnalysis
    11. MANDATORY: Generate realistic Gantt chart tasks with proper dependencies and timelines
    12. MANDATORY: Ensure all keyModules are relevant to the specific tender requirements
    13. MANDATORY: POD pricing must reflect actual resource requirements and market rates
    14. MANDATORY: Project milestones must align with tender submission and delivery requirements
    15. Be specific and avoid generic content - use actual data from analysis
    16. Make the proposal compelling by showing perfect alignment with requirements
    17. Ensure all sections are comprehensive and professional
    `

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert proposal writer with extensive experience in creating winning technical proposals. You specialize in comprehensive RFP responses with detailed project planning, technical specifications, and accurate pricing. Generate professional proposals that include all required sections: Executive Summary, Project Understanding, Key Modules, Scope Analysis, Timeline, Milestones, Technology Stack, POD Pricing, and Gantt Charts.'
          },
          {
            role: 'user',
            content: proposalPrompt
          }
        ],
        temperature: 0.2,
        max_tokens: 8000,
      }),
    })

    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'OpenAI API error')
    }

    const proposalResult = data.choices[0].message.content
    let proposalData
    
    try {
      // Clean and parse the JSON response
      let cleanedResult = proposalResult.trim()
      cleanedResult = cleanedResult.replace(/^```json\s*/, '').replace(/\s*```$/, '')
      cleanedResult = cleanedResult.replace(/^```\s*/, '').replace(/\s*```$/, '')
      
      const jsonMatch = cleanedResult.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        cleanedResult = jsonMatch[0]
      }
      
      proposalData = JSON.parse(cleanedResult)
    } catch (parseError) {
      console.error('JSON parsing failed:', parseError)
      throw new Error('Failed to parse AI response as JSON')
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        proposal: proposalData,
        message: 'Proposal generated successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error) {
    console.error('Error in generate-proposal function:', error)
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error.message 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})
