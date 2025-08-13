/*
  # Fix existing tender eligibility and risk values
  
  This migration updates all existing tenders that have pessimistic default values
  to use optimistic defaults unless there are explicit reasons in their analysis_data
  to keep them as problematic.
  
  Changes:
  1. Update 'not_eligible' to 'eligible' unless analysis_data shows explicit disqualifiers
  2. Update 'high' risk to 'low' risk unless analysis_data shows explicit high risks
  3. Update 'no_go' recommendations to 'go' unless analysis_data shows explicit concerns
  4. Keep 'needs_review' and 'medium' as they are (reasonable middle ground)
*/

-- First, let's see what we're working with (for logging)
DO $$
DECLARE
    total_tenders INTEGER;
    not_eligible_count INTEGER;
    high_risk_count INTEGER;
    no_go_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_tenders FROM tenders;
    SELECT COUNT(*) INTO not_eligible_count FROM tenders WHERE eligibility_status = 'not_eligible';
    SELECT COUNT(*) INTO high_risk_count FROM tenders WHERE risk_level = 'high';
    SELECT COUNT(*) INTO no_go_count FROM tenders WHERE recommendation = 'no_go';
    
    RAISE NOTICE 'BEFORE FIX - Total tenders: %, Not eligible: %, High risk: %, No go: %', 
        total_tenders, not_eligible_count, high_risk_count, no_go_count;
END $$;

-- Update eligibility_status from 'not_eligible' to 'eligible'
-- Only keep as 'not_eligible' if analysis_data explicitly shows disqualifiers
UPDATE tenders 
SET 
    eligibility_status = 'eligible',
    updated_at = now()
WHERE 
    eligibility_status = 'not_eligible'
    AND (
        -- No analysis data at all
        analysis_data IS NULL 
        OR
        -- Analysis data exists but doesn't contain explicit disqualifiers
        (
            analysis_data IS NOT NULL
            AND NOT (
                -- Check for explicit negative indicators in various possible structures
                (analysis_data->>'status' = 'not_eligible') OR
                (analysis_data->'eligibilityAnalysis'->>'status' = 'not_eligible') OR
                (analysis_data->'eligibility'->>'status' = 'not_eligible') OR
                (analysis_data->>'eligibilityStatus' = 'not_eligible') OR
                -- Check for explicit disqualifying text
                (LOWER(analysis_data::text) LIKE '%not eligible%') OR
                (LOWER(analysis_data::text) LIKE '%ineligible%') OR
                (LOWER(analysis_data::text) LIKE '%does not meet%') OR
                (LOWER(analysis_data::text) LIKE '%disqualified%') OR
                (LOWER(analysis_data::text) LIKE '%cannot bid%')
            )
        )
    );

-- Update risk_level from 'high' to 'low'
-- Only keep as 'high' if analysis_data explicitly shows high risks
UPDATE tenders 
SET 
    risk_level = 'low',
    updated_at = now()
WHERE 
    risk_level = 'high'
    AND (
        -- No analysis data at all
        analysis_data IS NULL 
        OR
        -- Analysis data exists but doesn't contain explicit high risk indicators
        (
            analysis_data IS NOT NULL
            AND NOT (
                -- Check for explicit high risk indicators in various possible structures
                (analysis_data->>'riskLevel' = 'high') OR
                (analysis_data->'riskAssessment'->>'level' = 'high') OR
                (analysis_data->'risk'->>'level' = 'high') OR
                -- Check for explicit high risk text
                (LOWER(analysis_data::text) LIKE '%high risk%') OR
                (LOWER(analysis_data::text) LIKE '%significant risk%') OR
                (LOWER(analysis_data::text) LIKE '%major risk%') OR
                (LOWER(analysis_data::text) LIKE '%critical risk%') OR
                (LOWER(analysis_data::text) LIKE '%severe risk%')
            )
        )
    );

-- Update recommendation from 'no_go' to 'go'
-- Only keep as 'no_go' if analysis_data explicitly shows major concerns
UPDATE tenders 
SET 
    recommendation = 'go',
    updated_at = now()
WHERE 
    recommendation = 'no_go'
    AND (
        -- No analysis data at all
        analysis_data IS NULL 
        OR
        -- Analysis data exists but doesn't contain explicit no-go indicators
        (
            analysis_data IS NOT NULL
            AND NOT (
                -- Check for explicit no-go indicators in various possible structures
                (analysis_data->>'recommendation' = 'no_go') OR
                (analysis_data->'recommendation'->>'decision' = 'no_go') OR
                -- Check for explicit negative recommendation text
                (LOWER(analysis_data::text) LIKE '%not recommend%') OR
                (LOWER(analysis_data::text) LIKE '%avoid%') OR
                (LOWER(analysis_data::text) LIKE '%do not proceed%') OR
                (LOWER(analysis_data::text) LIKE '%should not bid%') OR
                (LOWER(analysis_data::text) LIKE '%major concerns%')
            )
        )
    );

-- Also update any NULL values to optimistic defaults
UPDATE tenders 
SET 
    eligibility_status = 'eligible',
    updated_at = now()
WHERE eligibility_status IS NULL;

UPDATE tenders 
SET 
    risk_level = 'low',
    updated_at = now()
WHERE risk_level IS NULL;

UPDATE tenders 
SET 
    recommendation = 'go',
    updated_at = now()
WHERE recommendation IS NULL;

-- Log the results
DO $$
DECLARE
    total_tenders INTEGER;
    not_eligible_count INTEGER;
    high_risk_count INTEGER;
    no_go_count INTEGER;
    eligible_count INTEGER;
    low_risk_count INTEGER;
    go_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_tenders FROM tenders;
    SELECT COUNT(*) INTO not_eligible_count FROM tenders WHERE eligibility_status = 'not_eligible';
    SELECT COUNT(*) INTO high_risk_count FROM tenders WHERE risk_level = 'high';
    SELECT COUNT(*) INTO no_go_count FROM tenders WHERE recommendation = 'no_go';
    SELECT COUNT(*) INTO eligible_count FROM tenders WHERE eligibility_status = 'eligible';
    SELECT COUNT(*) INTO low_risk_count FROM tenders WHERE risk_level = 'low';
    SELECT COUNT(*) INTO go_count FROM tenders WHERE recommendation = 'go';
    
    RAISE NOTICE 'AFTER FIX - Total tenders: %', total_tenders;
    RAISE NOTICE 'Eligible: %, Not eligible: %, Needs review: %', 
        eligible_count, not_eligible_count, 
        (SELECT COUNT(*) FROM tenders WHERE eligibility_status = 'needs_review');
    RAISE NOTICE 'Low risk: %, Medium risk: %, High risk: %', 
        low_risk_count, 
        (SELECT COUNT(*) FROM tenders WHERE risk_level = 'medium'),
        high_risk_count;
    RAISE NOTICE 'Go: %, Conditional: %, No go: %', 
        go_count,
        (SELECT COUNT(*) FROM tenders WHERE recommendation = 'conditional'),
        no_go_count;
END $$;
