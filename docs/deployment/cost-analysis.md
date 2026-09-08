# Cost Structure & Analysis

## Overview

Kaenmai is designed to validate the product concept at minimal cost (~€0) using cloud services with generous free tiers.

## Current Cost Structure

### Stage 1: Validation (Current)

| Service | Tier | Monthly Cost | Usage Notes |
|---------|------|-------------|-------------|
| Vercel | Hobby | $0 | Personal / non-commercial use |
| Supabase | Free | $0 | Pauses after 7 days inactivity |
| Cloudflare | Free | $0 | Optional, can be added without cost |

**Total Monthly Cost: €0**

### Stage 2: Early Growth

| Service | Tier | Monthly Cost | Trigger |
|---------|------|-------------|--------|
| Vercel | Pro | ~$20 | When traffic exceeds Hobby limits |
| Supabase | Pro | ~$25 | When DB needs > 500MB storage |
| Cloudflare | Free | $0 | Add CDN/WAF layer |

**Total Monthly Cost: ~€50**

### Stage 3: Scaling

| Service | Tier | Monthly Cost | Trigger |
|---------|------|-------------|--------|
| AWS | RDS | ~$100 | When need dedicated PostgreSQL |
| AWS | EC2 | ~$50 | When need background workers |
| Redis | Basic | ~$15 | For caching and queues |

**Total Monthly Cost: ~€165**

## Service-Specific Details

### Vercel

**Hobby Plan Limitations**
- 1,000 build minutes/month
- 100GB bandwidth/month
- Automatic HTTPS
- Serverless functions

**When to Upgrade**
- Build times exceed 1,000 minutes
- Bandwidth exceeds 100GB
- Need custom domains (Pro plan)

**Commercial Use Note**
Vercel Hobby plan is for "personal / non-commercial use" per terms of service. Reassess hosting plan before operating Kaenmai as a commercial startup.

### Supabase

**Free Tier Limitations**
- 500MB database storage
- 2 databases
- Postgres 14
- Automatic backups

**Pause Behavior**
- Project pauses after ~1 week of inactivity
- Fine for active MVP development
- Not suitable for live products with real users

**When to Upgrade**
- Storage exceeds 500MB
- Need additional databases
- Need advanced features (Edge Functions)

### Cloudflare

**Free Tier Features**
- CDN with 100GB/month
- WAF (Web Application Firewall)
- DNS management
- Automatic HTTPS

**When to Add**
- When traffic grows beyond Supabase limits
- Need additional security layers
- Want improved global performance

## Cost Comparison Table

| Stage | Database | Hosting | CDN/WAF | Total |
|-------|----------|---------|---------|-------|
| 1 (Validation) | $0 | $0 | $0 | **$0** |
| 2 (Growth) | $25 | $20 | $0 | **$45** |
| 3 (Scale) | $100 | $50 | $15 | **$165** |

## Migration Paths

### Path 1: Keep on Supabase
- Upgrade to Pro when needed
- Add Cloudflare CDN
- Keep Vercel for hosting
- **Total: ~€45/month**

### Path 2: Self-Hosted
- Migrate DB to AWS RDS
- Keep Vercel for frontend
- Add Redis for queues
- **Total: ~€165/month**

### Path 3: Full Cloud
- AWS ECS for backend
- AWS RDS for database
- Cloudflare for CDN
- **Total: ~€200+/month**

## Real-World Usage Examples

### Scenario 1: MVP Development
- 10 daily active users
- 50 posts/day
- 200 messages/day
- **Estimated Cost: €0**

### Scenario 2: Beta Launch
- 100 daily active users
- 500 posts/day
- 2,000 messages/day
- **Estimated Cost: ~€50**

### Scenario 3: Production Scale
- 1,000+ daily active users
- 5,000+ posts/day
- 20,000+ messages/day
- **Estimated Cost: ~€200**

## Budget Forecasting

### First 6 Months
- Month 1-3: €0 (validation phase)
- Month 4-6: ~€50 (early growth)
- **Total: ~€250**

### First Year
- Month 7-12: ~€50/month
- **Total: ~€750**

### Year 2
- Month 13-24: ~€165/month (scaling)
- **Total: ~€3,240**

## Optimization Opportunities

1. **Database Optimization**
   - Review indexes (5-10 per table max)
   - Archive old data (posts > 1 year)
   - Compress text fields

2. **Caching Strategies**
   - Cache feed queries (1 minute)
   - Cache profiles (5 minutes)
   - Cache search results (1 hour)

3. **Storage Optimization**
   - Use Supabase Storage for files
   - Compress images (WebP format)
   - Limit avatar size (5MB max)

4. **Query Optimization**
   - Avoid SELECT *
   - Use cursor pagination
   - Limit embeds in PostgREST

## Monitoring Costs

### Vercel Dashboard
- View build minutes used
- Check bandwidth consumption
- Monitor serverless function calls

### Supabase Dashboard
- Check database size
- Monitor query performance
- View storage usage

### AWS Cost Explorer
- Track RDS costs
- Monitor EC2 usage
- View Redis expenses

## Transition Plan

### When to Move from Stage 1

**Trigger Points**
1. Supabase pauses project (inactivity)
2. Vercel Hobby limits reached
3. Need for advanced features

**Action Steps**
1. Backup current data
2. Test migration in staging
3. Gradually migrate users
4. Monitor new costs

### Migration Checklist

- [ ] Backup database
- [ ] Test new environment
- [ ] Migrate users
- [ ] Monitor performance
- [ ] Optimize costs

## Risk Analysis

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Supabase pause | High | Active development cycle |
| Vercel limits | Medium | Monitor usage closely |
| Cost spikes | High | Budget alerts setup |
| Migration failure | Critical | Test thoroughly first |

## Recommendations

1. **Start with Stage 1** (€0) for validation
2. **Add monitoring early** to track usage
3. **Plan migration** when approaching limits
4. **Test migrations** before full deployment
5. **Document costs** for transparency

## Additional Resources

- [Vercel Pricing](https://vercel.com/pricing)
- [Supabase Pricing](https://supabase.com/pricing)
- [Cloudflare Pricing](https://www.cloudflare.com/plans/)
- [AWS Pricing Calculator](https://calculator.aws/)

## Cost Tracking Template

```markdown
| Month | Database | Hosting | CDN | Total |
|-------|----------|---------|-----|-------|
| 2026-09 | $0 | $0 | $0 | $0 |
| 2026-10 | $25 | $20 | $0 | $45 |
| 2026-11 | $25 | $20 | $0 | $45 |
| 2026-12 | $100 | $50 | $15 | $165 |
```

## FAQ

**Q: Can I really run this for free?**
A: Yes, but Supabase pauses after 1 week of inactivity. Active development keeps it running.

**Q: When should I upgrade?**
A: When you hit the limits (storage, bandwidth, or build minutes).

**Q: Is Vercel Hobby suitable for production?**
A: The Hobby plan is for personal/non-commercial use only per terms of service.

**Q: How do I know when costs will spike?**
A: Set up alerts in Vercel, Supabase, and AWS dashboards.

**Q: Can I keep using Supabase at scale?**
A: Yes, upgrade to Pro or Enterprise plans when needed.
