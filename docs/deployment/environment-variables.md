# Environment Variables Guide

## Overview

Kaenmai requires 18+ environment variables to function properly. These are categorized by purpose and security requirements.

**Never commit `.env.local`** - it contains sensitive keys and secrets.

## Required Variables by Category

### Authentication & Sessions

| Variable | Purpose | Security Note |
|----------|---------|---------------|
| `AUTH_SECRET` | Session signing secret | Generate with: `openssl rand -base64 32` |
| `AUTH_TRUST_HOST` | Trust host header | `true` in production, `false` in development |
| `AUTH_GOOGLE_ID` | Google OAuth Client ID | From Google Cloud Console |
| `AUTH_GOOGLE_SECRET` | Google OAuth Client Secret | Keep private |
| `AUTH_LINKEDIN_ID` | LinkedIn App Client ID | From LinkedIn Developer Portal |
| `AUTH_LINKEDIN_SECRET` | LinkedIn App Client Secret | Keep private |

### Supabase Configuration

| Variable | Purpose | Example Value |
|----------|---------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | `https://abc123.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key | `eyJhbGciOiJ...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin role key | **Never expose publicly** |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://...:6543/db_name` |

### Web Application

| Variable | Purpose | Notes |
|----------|---------|-------|
| `NEXT_PUBLIC_SITE_URL` | App base URL | `https://kaenmai.vercel.app` |
| `KAENMAI_ADMIN_PROFILE_ID` | Admin user ID | UUID of admin account |

### Web Push & Notifications

| Variable | Purpose | Generation Command |
|----------|---------|---------------------|
| `VAPID_PUBLIC_KEY` | VAPID public key | `npx web-push generate-vapid-keys` |
| `VAPID_PRIVATE_KEY` | VAPID private key | Server-only |
| `VAPID_SUBJECT` | VAPID contact email | `mailto:kaenmai.admin@gmail.com` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public VAPID key | Same as `VAPID_PUBLIC_KEY` |
| `PUSH_DISPATCH_SECRET` | Push dispatch secret | `openssl rand -base64 32` |

## Validation Rules

### Security-Sensitive Variables
- `SUPABASE_SERVICE_ROLE_KEY`: Bypasses Row Level Security
- `VAPID_PRIVATE_KEY`: Never expose in browser
- `AUTH_SECRET`: Must be 32+ characters

### URL Patterns
- `NEXT_PUBLIC_SITE_URL`: Must include protocol (https://)
- `DATABASE_URL`: Must use port 6543 (pgbouncer)

## Setup Instructions

```bash
# Create environment file
cp .env.example .env.local

# Fill in values from:
# - Supabase project settings
# - OAuth provider consoles
# - Generated secrets

# Verify no sensitive data in git
git status --porcelain .env.local
```

## Common Issues

### Authentication Errors
- **Error**: `AUTH_SECRET too short`
  - **Solution**: Regenerate with `openssl rand -base64 32`

- **Error**: `Invalid AUTH_TRUST_HOST`
  - **Solution**: Set to `true` in production

### Supabase Connection Issues
- **Error**: `Connection refused`
  - **Solution**: Verify port 6543 in `DATABASE_URL`

- **Error**: `Auth.uid() returns null`
  - **Solution**: Using service role in browser context

### Web Push Failures
- **Error**: `VAPID keys invalid`
  - **Solution**: Generate new keys with `npx web-push generate-vapid-keys`

- **Error**: `Push dispatch failed`
  - **Solution**: Verify `PUSH_DISPATCH_SECRET` matches config

## Registry & Best Practices

1. **Rotate secrets regularly** (quarterly)
2. **Use different keys for staging/production**
3. **Never log sensitive variables**
4. **Store backup copies securely**
5. **Document when each variable was last rotated**

For production deployments, consider using:
- Vercel environment variables
- AWS Secrets Manager
- 1Password or equivalent

## Variable Dependencies

Some features require specific variables:

- **OAuth**: `AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET`
- **Web Push**: All `VAPID_*` variables + `PUSH_DISPATCH_SECRET`
- **Email Auth**: `DATABASE_URL` + Supabase Auth configuration
- **Admin Features**: `KAENMAI_ADMIN_PROFILE_ID`

## Example Configuration

```ini
# Production .env.local example
NEXT_PUBLIC_SITE_URL=https://kaenmai.vercel.app
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...

SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...  
DATABASE_URL=postgresql://postgres:password@localhost:6543/postgres

AUTH_SECRET=your-32-character-secret-here
AUTH_TRUST_HOST=true

AUTH_GOOGLE_ID=google-client-id.apps.googleusercontent.com
AUTH_GOOGLE_SECRET=google-secret-key

AUTH_LINKEDIN_ID=linkedin-client-id
AUTH_LINKEDIN_SECRET=linkedin-secret

VAPID_PUBLIC_KEY=BJv...==
VAPID_PRIVATE_KEY=AbCd...==
VAPID_SUBJECT=mailto:kaenmai.admin@gmail.com
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BJv...==
PUSH_DISPATCH_SECRET=dispatch-secret-32-chars

KAENMAI_ADMIN_PROFILE_ID=admin-profile-uuid-here
```

> 🔐 **Security Note**: The example above shows placeholder values. In production, use stronger, randomly generated secrets.

## Rotating Variables

### Rotation Procedure

1. **Generate new values**
   ```bash
   # For secrets
   openssl rand -base64 32
   
   # For VAPID keys
   npx web-push generate-vapid-keys
   ```

2. **Update staging first**
3. **Test thoroughly**
4. **Deploy to production**
5. **Document rotation**

### Specific Cases

**Service Role Key Rotation**:
- Update in Vercel
- No DB changes needed
- Existing sessions unaffected

**VAPID Keys**:
- Update `app_config` table
- Old subscriptions will fail (404/410)
- New subscriptions use new keys

**Auth Secret**:
- Invalidates all existing sessions
- Users will be logged out
- Expected after rotation
