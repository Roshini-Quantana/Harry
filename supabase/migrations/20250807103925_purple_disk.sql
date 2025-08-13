/*
  # Create extractions table for PDF text storage

  1. New Tables
    - `extractions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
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
    - Add index for text search on extracted_text
    - Add index for extraction_metadata
*/

CREATE TABLE IF NOT EXISTS extractions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  file_type text,
  extracted_text text,
  extraction_metadata jsonb DEFAULT '{}'::jsonb,
  analysis_data jsonb DEFAULT '{}'::jsonb,
  extraction_quality text CHECK (extraction_quality IN ('poor', 'fair', 'good', 'excellent')),
  processing_time_ms integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE extractions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can create their own extractions"
  ON extractions
  FOR INSERT
  TO public
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own extractions"
  ON extractions
  FOR SELECT
  TO public
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own extractions"
  ON extractions
  FOR UPDATE
  TO public
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own extractions"
  ON extractions
  FOR DELETE
  TO public
  USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_extractions_user_id ON extractions(user_id);
CREATE INDEX IF NOT EXISTS idx_extractions_created_at ON extractions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extractions_text_search ON extractions USING gin (to_tsvector('english', extracted_text));
CREATE INDEX IF NOT EXISTS idx_extractions_metadata ON extractions USING gin (extraction_metadata);

-- Create trigger for updated_at
CREATE TRIGGER update_extractions_updated_at
  BEFORE UPDATE ON extractions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Add foreign key constraint
ALTER TABLE extractions 
ADD CONSTRAINT extractions_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;