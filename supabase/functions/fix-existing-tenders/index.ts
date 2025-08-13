// @ts-ignore: Deno types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
// @ts-ignore: ESM import
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Declare Deno global for TypeScript
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Type definitions for better type safety
interface TenderData {
  id: string;
  title: string;
  eligibility_status: string | null;
  risk_level: string | null;
  recommendation: string | null;
  analysis_data: any;
}

interface UpdateData {
  eligibility_status?: string;
  risk_level?: string;
  recommendation?: string;
  updated_at?: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('=== FIX EXISTING TENDERS START ===')

    // Initialize Supabase client with service role key for admin access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing required environment variables')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Get user ID from JWT token
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('No authorization header')
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)

    if (userError || !user) {
      throw new Error(`Invalid token or user not found: ${userError?.message || 'Unknown error'}`)
    }

    console.log('Fixing tenders for user:', user.id)

    // First, get all tenders for this user to see what we're working with
    const { data: allTenders, error: fetchError } = await supabase
      .from('tenders')
      .select('id, title, eligibility_status, risk_level, recommendation, analysis_data')
      .eq('user_id', user.id) as { data: TenderData[] | null, error: any }

    if (fetchError) {
      throw new Error(`Failed to fetch tenders: ${fetchError.message}`)
    }

    console.log(`Found ${allTenders?.length || 0} tenders to analyze`)

    let fixedCount = 0
    const fixes: string[] = []

    for (const tender of allTenders || []) {
      let needsUpdate = false
      const updates: UpdateData = {}

      // Helper function to check for explicit negative indicators in analysis data
      const hasExplicitNegativeIndicator = (
        analysisData: any,
        field: string,
        negativeValues: string[],
        textIndicators: string[]
      ): boolean => {
        if (!analysisData) return false

        // Check direct field values
        const fieldValue = analysisData[field] ||
                          analysisData[field.replace('_', '')]?.status ||
                          analysisData[field.replace('_', '')]?.level ||
                          analysisData[field.replace('_', '')]?.decision

        if (negativeValues.includes(fieldValue)) return true

        // Check text content
        const analysisText = JSON.stringify(analysisData).toLowerCase()
        return textIndicators.some(indicator => analysisText.includes(indicator))
      }

      // Step 1: Fix eligibility_status
      if (tender.eligibility_status === 'not_eligible') {
        const hasExplicitDisqualifiers = hasExplicitNegativeIndicator(
          tender.analysis_data,
          'eligibility_status',
          ['not_eligible', 'ineligible'],
          ['not eligible', 'ineligible', 'does not meet', 'disqualified', 'not qualified']
        )

        if (!hasExplicitDisqualifiers) {
          updates.eligibility_status = 'eligible'
          needsUpdate = true
          fixes.push(`${tender.title}: eligibility_status 'not_eligible' → 'eligible'`)
        }
      }

      // Step 2: Fix risk_level
      if (tender.risk_level === 'high') {
        const hasExplicitHighRisk = hasExplicitNegativeIndicator(
          tender.analysis_data,
          'risk_level',
          ['high'],
          ['high risk', 'significant risk', 'major risk', 'severe risk']
        )

        if (!hasExplicitHighRisk) {
          updates.risk_level = 'low'
          needsUpdate = true
          fixes.push(`${tender.title}: risk_level 'high' → 'low'`)
        }
      }

      // Step 3: Handle NULL values first
      if (!tender.eligibility_status) {
        updates.eligibility_status = 'eligible'
        needsUpdate = true
        fixes.push(`${tender.title}: eligibility_status NULL → 'eligible'`)
      }
      if (!tender.risk_level) {
        updates.risk_level = 'low'
        needsUpdate = true
        fixes.push(`${tender.title}: risk_level NULL → 'low'`)
      }
      if (!tender.recommendation) {
        updates.recommendation = 'go'
        needsUpdate = true
        fixes.push(`${tender.title}: recommendation NULL → 'go'`)
      }

      // Step 4: Ensure consistency between eligibility and recommendation
      const finalEligibility = updates.eligibility_status || tender.eligibility_status
      const currentRecommendation = updates.recommendation || tender.recommendation

      if (finalEligibility === 'not_eligible' && currentRecommendation !== 'no_go') {
        updates.recommendation = 'no_go'
        needsUpdate = true
        fixes.push(`${tender.title}: consistency fix - not_eligible → no_go recommendation`)
      } else if (finalEligibility === 'needs_review' && currentRecommendation !== 'conditional') {
        updates.recommendation = 'conditional'
        needsUpdate = true
        fixes.push(`${tender.title}: consistency fix - needs_review → conditional recommendation`)
      } else if (finalEligibility === 'eligible' && currentRecommendation === 'no_go') {
        // Only change no_go to go if there are no explicit concerns
        const hasExplicitNoGo = hasExplicitNegativeIndicator(
          tender.analysis_data,
          'recommendation',
          ['no_go', 'avoid'],
          ['not recommend', 'avoid', 'do not proceed', 'major concerns', 'should not bid']
        )

        if (!hasExplicitNoGo) {
          updates.recommendation = 'go'
          needsUpdate = true
          fixes.push(`${tender.title}: consistency fix - eligible + no explicit concerns → go`)
        }
      }

      // Apply updates if needed
      if (needsUpdate) {
        updates.updated_at = new Date().toISOString()

        try {
          const { error: updateError } = await supabase
            .from('tenders')
            .update(updates)
            .eq('id', tender.id)

          if (updateError) {
            console.error(`Failed to update tender ${tender.id}:`, updateError)
            fixes.push(`ERROR updating ${tender.title}: ${updateError.message}`)
          } else {
            fixedCount++
            console.log(`✅ Fixed tender: ${tender.title}`)
          }
        } catch (updateException) {
          console.error(`Exception updating tender ${tender.id}:`, updateException)
          fixes.push(`EXCEPTION updating ${tender.title}: ${updateException.message}`)
        }
      } else {
        console.log(`⏭️ No changes needed for: ${tender.title}`)
      }
    }

    console.log('=== FIX COMPLETE ===')
    console.log(`Fixed ${fixedCount} out of ${allTenders?.length || 0} tenders`)
    console.log('All changes:', fixes)

    const successMessage = fixedCount > 0
      ? `Successfully fixed ${fixedCount} tenders with consistency issues`
      : 'All tenders are already consistent - no fixes needed'

    return new Response(
      JSON.stringify({
        success: true,
        message: successMessage,
        totalTenders: allTenders?.length || 0,
        fixedCount: fixedCount,
        fixes: fixes,
        summary: {
          processed: allTenders?.length || 0,
          fixed: fixedCount,
          skipped: (allTenders?.length || 0) - fixedCount
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error) {
    console.error('=== ERROR IN FIX EXISTING TENDERS ===')
    console.error('Error details:', error)

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
    const errorStack = error instanceof Error ? error.stack : undefined

    return new Response(
      JSON.stringify({
        success: false,
        error: `Failed to fix tenders: ${errorMessage}`,
        details: errorStack,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})
