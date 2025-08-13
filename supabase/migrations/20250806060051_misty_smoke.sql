/*
  # Add extracted text storage to tenders table

  1. New Columns
    - `extracted_text` (text) - Stores the full extracted text content from uploaded documents
    - `extraction_metadata` (jsonb) - Stores metadata about the extraction process

  2. Updates
    - Add column to store extracted document text
    - Add metadata column for extraction details like method used, confidence, etc.

  3. Security
    - Existing RLS policies will apply to new columns
*/

-- Add column to store extracted text content
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenders' AND column_name = 'extracted_text'
  ) THEN
    ALTER TABLE public.tenders ADD COLUMN extracted_text TEXT;
  END IF;
END $$;

-- Add column to store extraction metadata
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenders' AND column_name = 'extraction_metadata'
  ) THEN
    ALTER TABLE public.tenders ADD COLUMN extraction_metadata JSONB;
  END IF;
END $$;

-- Create index for text search on extracted content
CREATE INDEX IF NOT EXISTS idx_tenders_extracted_text_search 
ON public.tenders USING gin(to_tsvector('english', extracted_text));

-- Create index for extraction metadata
CREATE INDEX IF NOT EXISTS idx_tenders_extraction_metadata 
ON public.tenders USING gin(extraction_metadata);