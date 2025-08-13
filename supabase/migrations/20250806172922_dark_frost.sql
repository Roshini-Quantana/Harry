/*
  # Create extractions table for PDF text extraction storage

  1. New Tables
    - `extractions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `tender_id` (uuid, foreign key to tenders, nullable)
      - `file_name` (text)
      - `file_size` (bigint)
      - `file_type` (text)
      - `extracted_text` (text)
      - `extraction_metadata` (jsonb)
      - `analysis_data` (jsonb)
      - `extraction_quality` (text)
      - `processing_time_ms` (integer)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `extractions` table
    - Add policies for users to manage their own extractions

  3. Indexes
    - Add full-text search index on extracted_text
    - Add index on extraction_metadata for JSON queries
*/

CREATE TABLE IF NOT EXISTS extractions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tender_id uuid,
  file_name text NOT NULL,
  file_size bigint NOT NULL,
  file_type text NOT NULL,
  extracted_text text,
  extraction_metadata jsonb DEFAULT '{}',
  analysis_data jsonb DEFAULT '{}',
  extraction_quality text DEFAULT 'unknown' CHECK (extraction_quality IN ('excellent', 'good', 'fair', 'poor', 'unknown')),
  processing_time_ms integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE extractions ENABLE ROW LEVEL SECURITY;

-- Add foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'extractions_user_id_fkey'
  ) THEN
    ALTER TABLE extractions ADD CONSTRAINT extractions_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'extractions_tender_id_fkey'
  ) THEN
    ALTER TABLE extractions ADD CONSTRAINT extractions_tender_id_fkey 
    FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create RLS policies
CREATE POLICY "Users can create their own extractions"
  ON extractions
  FOR INSERT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own extractions"
  ON extractions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own extractions"
  ON extractions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own extractions"
  ON extractions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_extractions_user_id ON extractions(user_id);
CREATE INDEX IF NOT EXISTS idx_extractions_tender_id ON extractions(tender_id);
CREATE INDEX IF NOT EXISTS idx_extractions_created_at ON extractions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extractions_text_search ON extractions USING gin (to_tsvector('english', extracted_text));
CREATE INDEX IF NOT EXISTS idx_extractions_metadata ON extractions USING gin (extraction_metadata);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_extractions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_extractions_updated_at
  BEFORE UPDATE ON extractions
  FOR EACH ROW
  EXECUTE FUNCTION update_extractions_updated_at();