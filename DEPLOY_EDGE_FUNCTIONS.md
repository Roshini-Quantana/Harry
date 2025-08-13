# 🚀 Deploy Supabase Edge Functions

## 📋 Prerequisites
1. **Supabase CLI installed**: `npm install -g supabase`
2. **Logged into Supabase**: `supabase login`
3. **Project linked**: `supabase link --project-ref wkwsmbetnooakezojqji`

## 🔧 Deploy All Functions

### Option 1: Deploy All Functions at Once
```bash
supabase functions deploy
```

### Option 2: Deploy Individual Functions
```bash
# Deploy the new fix function
supabase functions deploy fix-existing-tenders

# Deploy other functions if needed
supabase functions deploy analyze-extracted-text
supabase functions deploy extract-pdf-text
supabase functions deploy check-eligibility
supabase functions deploy assess-risk
supabase functions deploy analyze-tender
```

## 🔍 Check Function Status
```bash
# List all deployed functions
supabase functions list

# Check function logs
supabase functions logs fix-existing-tenders
```

## 🌐 Function URLs
After deployment, your functions will be available at:
- `https://wkwsmbetnooakezojqji.supabase.co/functions/v1/fix-existing-tenders`
- `https://wkwsmbetnooakezojqji.supabase.co/functions/v1/analyze-extracted-text`
- etc.

## 🔑 Environment Variables
Make sure these are set in your Supabase project:
- `OPENAI_API_KEY` - Your OpenAI API key
- `SUPABASE_URL` - Your Supabase URL (auto-set)
- `SUPABASE_SERVICE_ROLE_KEY` - Your service role key (auto-set)

## ⚡ Quick Fix (No Deployment Needed)
**The "Fix All Tenders" button now works directly from the frontend** - no Edge Function deployment required! 

The button will:
1. Fetch all your tenders from the database
2. Check each tender's analysis_data for explicit negative indicators
3. Update only those tenders that don't have explicit reasons to be problematic
4. Change `not_eligible` → `eligible`, `high` risk → `low` risk, etc.

## 🧪 Test the Fix
1. Go to **Tender Analysis** page
2. Click **"Fix All Tenders"** button
3. Wait for success message
4. Refresh page to see updated values

## 🔧 Troubleshooting

### If Edge Function deployment fails:
1. Check you're logged in: `supabase status`
2. Check project is linked: `supabase projects list`
3. Try deploying one function at a time

### If the frontend fix fails:
1. Check browser console for errors
2. Verify you're logged in to the app
3. Check database permissions (RLS policies)

## 📊 Expected Results
After running the fix:
- Most tenders should show as **"Eligible"** instead of "Not eligible"
- Most tenders should show **"Low risk"** instead of "High risk"  
- Most tenders should show **"GO"** recommendation instead of "NO_GO"

Only tenders with explicit negative indicators in their analysis_data will remain as problematic.
