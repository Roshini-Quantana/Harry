# Enhanced Proposal Generator - Deployment Guide

## Prerequisites

1. **Supabase CLI** installed and configured
2. **OpenAI API Key** with GPT-4o access
3. **Node.js** and **npm** for local development
4. **Git** for version control

## Deployment Steps

### 1. Deploy Supabase Edge Function

```bash
# Navigate to project directory
cd project

# Deploy the enhanced generate-proposal function
supabase functions deploy generate-proposal

# Verify deployment
supabase functions list
```

### 2. Set Environment Variables

```bash
# Set OpenAI API key in Supabase
supabase secrets set OPENAI_API_KEY=your_openai_api_key_here

# Verify secrets
supabase secrets list
```

### 3. Test Edge Function

```bash
# Test the function locally (optional)
supabase functions serve generate-proposal

# Or test deployed function
curl -X POST 'https://your-project.supabase.co/functions/v1/generate-proposal' \
  -H 'Authorization: Bearer YOUR_ANON_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "tenderId": "test-tender-id",
    "companyProfile": {
      "company_name": "Test Company",
      "capabilities": ["Web Development", "AI/ML"],
      "certifications": ["ISO 9001"]
    }
  }'
```

### 4. Deploy Frontend Changes

```bash
# Build the application
npm run build

# Deploy to your hosting platform (Vercel, Netlify, etc.)
# Or if using Supabase hosting:
supabase deploy
```

### 5. Verify Deployment

1. **Navigate to Proposal Generator**
   - Go to your application
   - Upload and analyze a tender
   - Click "Generate Proposal"

2. **Check All Sections**
   - Executive Summary ✓
   - Project Understanding ✓
   - Key Modules ✓
   - Scope Analysis ✓
   - Project Timeline ✓
   - Project Milestones ✓
   - Description Modules ✓
   - Technology Stack ✓
   - POD-Pricing ✓
   - Gantt Chart ✓

3. **Test Export Functionality**
   - Click "Export Proposal"
   - Verify Markdown file download
   - Check content completeness

## Configuration Options

### AI Model Configuration

In `supabase/functions/generate-proposal/index.ts`:

```typescript
// Model settings
model: 'gpt-4o',           // Use GPT-4o for best results
temperature: 0.2,          // Low temperature for consistency
max_tokens: 8000,          // High token limit for comprehensive output
```

### Export Settings

In `src/pages/ProposalGenerator.tsx`:

```typescript
// Export filename format
link.download = `enhanced-proposal-${tender.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.md`;
```

## Troubleshooting

### Common Issues

1. **"OpenAI API key not configured"**
   - Ensure OPENAI_API_KEY is set in Supabase secrets
   - Verify API key has GPT-4o access

2. **"Proposal generation failed"**
   - Check Supabase function logs: `supabase functions logs generate-proposal`
   - Verify tender has analysis_data

3. **"Export not working"**
   - Check browser console for errors
   - Ensure proposal data is loaded

4. **"Missing sections in UI"**
   - Clear browser cache
   - Check for TypeScript compilation errors

### Debug Commands

```bash
# View function logs
supabase functions logs generate-proposal --follow

# Check function status
supabase functions list

# Test locally
supabase start
supabase functions serve generate-proposal
```

## Performance Optimization

### 1. Caching Strategy
- Cache generated proposals in database
- Implement proposal versioning
- Store export files temporarily

### 2. Error Handling
- Retry logic for API failures
- Graceful degradation for missing data
- User-friendly error messages

### 3. Monitoring
- Track proposal generation success rates
- Monitor API usage and costs
- Log user interactions

## Security Considerations

### 1. API Key Protection
- Store OpenAI API key in Supabase secrets
- Never expose in client-side code
- Rotate keys regularly

### 2. Data Privacy
- Ensure tender data is properly secured
- Implement user access controls
- Log sensitive operations

### 3. Rate Limiting
- Implement rate limiting for proposal generation
- Monitor API usage patterns
- Set usage quotas per user

## Maintenance

### 1. Regular Updates
- Monitor OpenAI model updates
- Update prompts based on feedback
- Refine proposal templates

### 2. Backup Strategy
- Regular database backups
- Export proposal templates
- Version control for prompts

### 3. Performance Monitoring
- Track response times
- Monitor error rates
- Analyze user feedback

## Support

### Documentation
- [Enhanced Proposal Schema](./ENHANCED_PROPOSAL_SCHEMA.md)
- [Implementation Details](./ENHANCED_PROPOSAL_IMPLEMENTATION.md)
- [API Documentation](./API_DOCUMENTATION.md)

### Contact
- Technical Issues: Check Supabase logs
- Feature Requests: Create GitHub issues
- General Support: Review documentation

## Success Checklist

- [ ] Edge function deployed successfully
- [ ] Environment variables configured
- [ ] All 10 proposal sections working
- [ ] Export functionality operational
- [ ] Error handling implemented
- [ ] Performance optimized
- [ ] Security measures in place
- [ ] Documentation updated
- [ ] Testing completed
- [ ] Monitoring configured

## Next Steps

1. **User Training**: Train users on new features
2. **Feedback Collection**: Gather user feedback
3. **Iterative Improvements**: Refine based on usage
4. **Advanced Features**: Add PDF export, templates
5. **Integration**: Connect with other systems
6. **Analytics**: Implement usage analytics

The enhanced proposal generator is now ready for production use with comprehensive RFP response capabilities!
