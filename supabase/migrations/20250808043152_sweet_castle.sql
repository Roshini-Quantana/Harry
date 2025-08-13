/*
  # Fix Profile Columns

  1. New Columns
    - Add missing profile columns for company details
    - Add financial limits and risk preferences as JSONB
    - Add contact and business information fields
  
  2. Security
    - Maintain existing RLS policies
    - No changes to security model
*/

-- Add missing columns to profiles table if they don't exist
DO $$
BEGIN
  -- Add registration_number column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'registration_number'
  ) THEN
    ALTER TABLE profiles ADD COLUMN registration_number text;
  END IF;

  -- Add address column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'address'
  ) THEN
    ALTER TABLE profiles ADD COLUMN address text;
  END IF;

  -- Add city column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'city'
  ) THEN
    ALTER TABLE profiles ADD COLUMN city text;
  END IF;

  -- Add state column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'state'
  ) THEN
    ALTER TABLE profiles ADD COLUMN state text;
  END IF;

  -- Add postal_code column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'postal_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN postal_code text;
  END IF;

  -- Add country column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'country'
  ) THEN
    ALTER TABLE profiles ADD COLUMN country text DEFAULT 'India';
  END IF;

  -- Add phone column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'phone'
  ) THEN
    ALTER TABLE profiles ADD COLUMN phone text;
  END IF;

  -- Add email column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email text;
  END IF;

  -- Add website column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'website'
  ) THEN
    ALTER TABLE profiles ADD COLUMN website text;
  END IF;

  -- Add description column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'description'
  ) THEN
    ALTER TABLE profiles ADD COLUMN description text;
  END IF;

  -- Add established_year column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'established_year'
  ) THEN
    ALTER TABLE profiles ADD COLUMN established_year text;
  END IF;

  -- Add employee_count column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'employee_count'
  ) THEN
    ALTER TABLE profiles ADD COLUMN employee_count text;
  END IF;

  -- Add annual_revenue column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'annual_revenue'
  ) THEN
    ALTER TABLE profiles ADD COLUMN annual_revenue text;
  END IF;

  -- Add certifications column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'certifications'
  ) THEN
    ALTER TABLE profiles ADD COLUMN certifications jsonb DEFAULT '[]'::jsonb;
  END IF;

  -- Add capabilities column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'capabilities'
  ) THEN
    ALTER TABLE profiles ADD COLUMN capabilities jsonb DEFAULT '[]'::jsonb;
  END IF;

  -- Add tech_stack column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'tech_stack'
  ) THEN
    ALTER TABLE profiles ADD COLUMN tech_stack jsonb DEFAULT '[]'::jsonb;
  END IF;

  -- Add financial_limits column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'financial_limits'
  ) THEN
    ALTER TABLE profiles ADD COLUMN financial_limits jsonb DEFAULT '{}'::jsonb;
  END IF;

  -- Add risk_preferences column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'risk_preferences'
  ) THEN
    ALTER TABLE profiles ADD COLUMN risk_preferences jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;