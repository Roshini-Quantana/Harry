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
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    console.log('Starting recommendation consistency fix...')

    // Get all tenders with inconsistent recommendation vs eligibility
    const { data: tenders, error: fetchError } = await supabase
      .from('tenders')
      .select('id, title, eligibility_status, recommendation, analysis_data')

    if (fetchError) {
      throw new Error(`Failed to fetch tenders: ${fetchError.message}`)
    }

    const fixes: string[] = []
    let fixedCount = 0

    for (const tender of tenders || []) {
      let needsUpdate = false
      const updates: any = {}

      // Determine correct recommendation based on eligibility status
      let correctRecommendation = tender.recommendation

      if (tender.eligibility_status === 'not_eligible') {
        // Not eligible should have no_go recommendation
        if (tender.recommendation !== 'no_go') {
          correctRecommendation = 'no_go'
          needsUpdate = true
          fixes.push(`${tender.title}: eligibility='not_eligible' → recommendation='no_go' (was '${tender.recommendation}')`)
        }
      } else if (tender.eligibility_status === 'needs_review') {
        // Needs review should have conditional recommendation
        if (tender.recommendation !== 'conditional') {
          correctRecommendation = 'conditional'
          needsUpdate = true
          fixes.push(`${tender.title}: eligibility='needs_review' → recommendation='conditional' (was '${tender.recommendation}')`)
        }
      } else if (tender.eligibility_status === 'eligible') {
        // Eligible can have 'go' or 'conditional', but not 'no_go'
        if (tender.recommendation === 'no_go') {
          // Check if there's explicit analysis data supporting no_go
          const hasExplicitNoGo = tender.analysis_data && (
            tender.analysis_data.recommendation?.decision === 'no_go' ||
            JSON.stringify(tender.analysis_data).toLowerCase().includes('not recommend') ||
            JSON.stringify(tender.analysis_data).toLowerCase().includes('avoid') ||
            JSON.stringify(tender.analysis_data).toLowerCase().includes('do not proceed') ||
            JSON.stringify(tender.analysis_data).toLowerCase().includes('major concerns')
          )

          if (!hasExplicitNoGo) {
            correctRecommendation = 'go'
            needsUpdate = true
            fixes.push(`${tender.title}: eligibility='eligible' but recommendation='no_go' → 'go' (no explicit concerns found)`)
          }
        }
      }

      // Apply updates if needed
      if (needsUpdate) {
        updates.recommendation = correctRecommendation
        updates.updated_at = new Date().toISOString()

        const { error: updateError } = await supabase
          .from('tenders')
          .update(updates)
          .eq('id', tender.id)

        if (updateError) {
          console.error(`Failed to update tender ${tender.id}:`, updateError)
          fixes.push(`ERROR updating ${tender.title}: ${updateError.message}`)
        } else {
          fixedCount++
        }
      }
    }

    console.log(`Fixed ${fixedCount} tenders with inconsistent recommendations`)

    return new Response(
      JSON.stringify({ 
        success: true,
        message: `Fixed ${fixedCount} tenders with inconsistent recommendations`,
        fixes: fixes,
        totalProcessed: tenders?.length || 0,
        fixedCount: fixedCount
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error) {
    console.error('Error in fix-recommendation-consistency function:', error)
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
