/*
  # Add complete company profile columns

  1. New Columns Added
    - `registration_number` (text) - Company registration/CIN number
    - `address` (text) - Complete company address
    - `city` (text) - City name
    - `state` (text) - State name
    - `postal_code` (text) - Postal/ZIP code
    - `country` (text) - Country name with default 'India'
    - `established_year` (text) - Year company was established
    - `employee_count` (text) - Number of employees
    - `annual_revenue` (text) - Annual revenue information
    - `certifications` (jsonb) - Array of company certifications
    - `capabilities` (jsonb) - Array of company capabilities
    - `tech_stack` (jsonb) - Array of technologies used
    - `financial_limits` (jsonb) - Financial capacity limits
    - `risk_preferences` (jsonb) - Risk tolerance preferences

  2. Safety
    - Uses IF NOT EXISTS checks to prevent errors
    - Sets appropriate default values
    - Maintains existing data integrity
*/

-- Add registration_number column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'registration_number'
  ) THEN
    ALTER TABLE profiles ADD COLUMN registration_number text;
  END IF;
END $$;

-- Add address column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'address'
  ) THEN
    ALTER TABLE profiles ADD COLUMN address text;
  END IF;
END $$;

-- Add city column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'city'
  ) THEN
    ALTER TABLE profiles ADD COLUMN city text;
  END IF;
END $$;

-- Add state column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'state'
  ) THEN
    ALTER TABLE profiles ADD COLUMN state text;
  END IF;
END $$;

-- Add postal_code column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'postal_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN postal_code text;
  END IF;
END $$;

-- Add country column with default
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'country'
  ) THEN
    ALTER TABLE profiles ADD COLUMN country text DEFAULT 'India';
  END IF;
END $$;

-- Add established_year column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'established_year'
  ) THEN
    ALTER TABLE profiles ADD COLUMN established_year text;
  END IF;
END $$;

-- Add employee_count column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'employee_count'
  ) THEN
    ALTER TABLE profiles ADD COLUMN employee_count text;
  END IF;
END $$;

-- Add annual_revenue column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'annual_revenue'
  ) THEN
    ALTER TABLE profiles ADD COLUMN annual_revenue text;
  END IF;
END $$;

-- Add certifications column with default empty array
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'certifications'
  ) THEN
    ALTER TABLE profiles ADD COLUMN certifications jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Add capabilities column with default empty array
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'capabilities'
  ) THEN
    ALTER TABLE profiles ADD COLUMN capabilities jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Add tech_stack column with default empty array
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'tech_stack'
  ) THEN
    ALTER TABLE profiles ADD COLUMN tech_stack jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Add financial_limits column with default empty object
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'financial_limits'
  ) THEN
    ALTER TABLE profiles ADD COLUMN financial_limits jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- Add risk_preferences column with default empty object
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'risk_preferences'
  ) THEN
    ALTER TABLE profiles ADD COLUMN risk_preferences jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;