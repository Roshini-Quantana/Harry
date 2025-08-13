/*
  # Add missing columns to profiles table

  1. New Columns
    - `registration_number` (text) - Company registration number
    - `address` (text) - Company address
    - `city` (text) - City
    - `state` (text) - State
    - `postal_code` (text) - Postal code
    - `phone` (text) - Phone number
    - `email` (text) - Email address
    - `website` (text) - Website URL
    - `description` (text) - Company description
    - `financial_limits` (jsonb) - Financial capacity limits
    - `risk_preferences` (jsonb) - Risk tolerance preferences

  2. Updates
    - Ensure all existing columns have proper defaults
    - Update existing jsonb columns to have proper defaults
*/

-- Add missing columns to profiles table
DO $$
BEGIN
  -- Add registration_number if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'registration_number'
  ) THEN
    ALTER TABLE profiles ADD COLUMN registration_number text;
  END IF;

  -- Add address if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'address'
  ) THEN
    ALTER TABLE profiles ADD COLUMN address text;
  END IF;

  -- Add city if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'city'
  ) THEN
    ALTER TABLE profiles ADD COLUMN city text;
  END IF;

  -- Add state if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'state'
  ) THEN
    ALTER TABLE profiles ADD COLUMN state text;
  END IF;

  -- Add postal_code if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'postal_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN postal_code text;
  END IF;

  -- Add phone if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'phone'
  ) THEN
    ALTER TABLE profiles ADD COLUMN phone text;
  END IF;

  -- Add email if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email text;
  END IF;

  -- Add website if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'website'
  ) THEN
    ALTER TABLE profiles ADD COLUMN website text;
  END IF;

  -- Add description if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'description'
  ) THEN
    ALTER TABLE profiles ADD COLUMN description text;
  END IF;

  -- Add financial_limits if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'financial_limits'
  ) THEN
    ALTER TABLE profiles ADD COLUMN financial_limits jsonb DEFAULT '{}'::jsonb;
  END IF;

  -- Add risk_preferences if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'risk_preferences'
  ) THEN
    ALTER TABLE profiles ADD COLUMN risk_preferences jsonb DEFAULT '{}'::jsonb;
  END IF;

  -- Ensure existing jsonb columns have proper defaults
  UPDATE profiles SET certifications = '[]'::jsonb WHERE certifications IS NULL;
  UPDATE profiles SET capabilities = '[]'::jsonb WHERE capabilities IS NULL;
  UPDATE profiles SET tech_stack = '[]'::jsonb WHERE tech_stack IS NULL;
  UPDATE profiles SET financial_limits = '{}'::jsonb WHERE financial_limits IS NULL;
  UPDATE profiles SET risk_preferences = '{}'::jsonb WHERE risk_preferences IS NULL;
END $$;