# Setup Guide - GitHub Issue Notifier

## ✅ Phase 0: Foundation - COMPLETED

All core infrastructure has been successfully set up!

### What's Been Built

#### 1. Turborepo Monorepo ✅
- Configured pnpm workspaces
- Turborepo for build caching
- Root-level scripts for all operations
- Proper dependency management

**Files Created:**
- [package.json](package.json)
- [pnpm-workspace.yaml](pnpm-workspace.yaml)
- [turbo.json](turbo.json)

#### 2. Next.js 15 with App Router ✅
- Modern App Router architecture
- TypeScript strict mode enabled
- TailwindCSS configured
- Dark mode with next-themes
- Inter & JetBrains Mono fonts

**Key Files:**
- [apps/web/app/layout.tsx](apps/web/app/layout.tsx) - Root layout with theme provider
- [apps/web/app/page.tsx](apps/web/app/page.tsx) - Home page with theme toggle
- [apps/web/app/globals.css](apps/web/app/globals.css) - Dark mode color system
- [apps/web/tailwind.config.ts](apps/web/tailwind.config.ts) - Tailwind configuration

#### 3. Prisma with Multi-Tenant Schema ✅
- Complete database schema designed
- Multi-tenant architecture with row-level isolation
- Automatic tenant filtering middleware
- All models with proper indexes

**Key Files:**
- [packages/db/prisma/schema.prisma](packages/db/prisma/schema.prisma) - Full multi-tenant schema
- [packages/db/index.ts](packages/db/index.ts) - Prisma client singleton
- [apps/web/server/db/middleware.ts](apps/web/server/db/middleware.ts) - Tenant filtering

**Database Models:**
- ✅ User (with subscription tiers & quotas)
- ✅ Repository
- ✅ RepositoryCollaborator (role-based access)
- ✅ RepositorySettings
- ✅ Issue
- ✅ Participant (with engagement scores)
- ✅ EmailDraft
- ✅ EmailRecipient
- ✅ Unsubscribe
- ✅ Consent (GDPR compliance)
- ✅ AuditLog
- ✅ WebhookDelivery

#### 4. tRPC with Tenant Context ✅
- End-to-end type safety
- Automatic tenant-scoped context
- Protected procedures for authenticated routes
- Router structure in place

**Key Files:**
- [apps/web/server/trpc/trpc.ts](apps/web/server/trpc/trpc.ts) - tRPC configuration & middleware
- [apps/web/server/trpc/root.ts](apps/web/server/trpc/root.ts) - Root router
- [apps/web/app/api/trpc/[trpc]/route.ts](apps/web/app/api/trpc/[trpc]/route.ts) - API handler

**Routers Created:**
- ✅ github - Repository management
- ✅ issues - Issue listing
- ✅ drafts - Email draft management
- ✅ settings - Repository settings

#### 5. Docker Compose ✅
- PostgreSQL 16 (port 5432)
- Redis 7 (port 6379)
- Mailhog for local email testing (ports 1025, 8025)

**File:** [docker-compose.yml](docker-compose.yml)

#### 6. Configuration Files ✅
- ESLint with Next.js rules
- Prettier for code formatting
- Environment variable templates
- TypeScript strict mode

**Files:**
- [.eslintrc.json](apps/web/.eslintrc.json)
- [.prettierrc](.prettierrc)
- [.env.example](.env.example)
- [apps/web/.env.local](apps/web/.env.local)

#### 7. Dark Mode Implementation ✅
- Next-themes integration
- Theme provider component
- Theme toggle button with icon animation
- GitHub-inspired color palette

**Files:**
- [apps/web/components/providers/theme-provider.tsx](apps/web/components/providers/theme-provider.tsx)
- [apps/web/components/ui/theme-toggle.tsx](apps/web/components/ui/theme-toggle.tsx)

#### 8. Shared Packages ✅
- Common utilities (cn, date formatters)
- Shared types (Email schema, engagement scores)
- Reusable across all apps

**Files:**
- [packages/shared/types.ts](packages/shared/types.ts)
- [packages/shared/utils.ts](packages/shared/utils.ts)

---

## Next Steps: Phase 1 - GitHub Integration

Now that the foundation is complete, here's what comes next:

### Required Before Starting Dev Server

1. **Install Docker Desktop** (if not already installed)
   - Download from: https://www.docker.com/products/docker-desktop

2. **Start Database Services**
   ```bash
   docker compose up -d
   ```

3. **Run Database Migrations**
   ```bash
   pnpm db:migrate
   ```

4. **Create GitHub OAuth App** (for authentication)
   - Go to: https://github.com/settings/developers
   - Create new OAuth App
   - Homepage URL: `http://localhost:3000`
   - Callback URL: `http://localhost:3000/api/auth/callback/github`
   - Copy Client ID and Client Secret to `.env.local`

5. **Generate Encryption Key**
   ```bash
   openssl rand -hex 32
   ```
   Add to `.env.local` as `ENCRYPTION_KEY`

6. **Generate NextAuth Secret**
   ```bash
   openssl rand -base64 32
   ```
   Add to `.env.local` as `NEXTAUTH_SECRET`

### Starting the Development Server

Once the above is complete:

```bash
# Start the Next.js dev server
pnpm dev
```

Visit:
- **App**: http://localhost:3000
- **Mailhog UI**: http://localhost:8025 (email testing)
- **Prisma Studio**: `pnpm db:studio` (database GUI)

---

## Phase 1 Tasks (Upcoming)

1. **GitHub OAuth Integration**
   - Implement NextAuth.js callbacks
   - Store encrypted access tokens
   - Handle token refresh

2. **GitHub App Setup**
   - Create GitHub App for webhooks
   - Implement installation flow
   - Webhook signature verification

3. **Issue Syncing Service**
   - Poll GitHub API (15-min intervals)
   - Parse issues and metadata
   - Extract participants (creator, commenters, reactors)

4. **Participant Extraction**
   - Engagement score calculation
   - Email discovery from GitHub
   - Activity tracking

5. **Repository Management UI**
   - Add repository page
   - Repository list view
   - Collaborator invitation system

---

## Project Architecture Overview

### Multi-Tenant Model

```
User (Tenant)
  ├─ Email Quota (100 free, upgradeable)
  ├─ Subscription Tier (FREE/STARTER/PRO/UNLIMITED)
  ├─ Created Repositories
  └─ Collaborator Access

Repository
  ├─ Created By (OWNER)
  ├─ Collaborators (ADMIN/MEMBER/VIEWER)
  ├─ Issues
  │   └─ Participants (engagement scores)
  └─ Email Drafts
      └─ Recipients (selectable)
```

### Data Isolation

All queries automatically filtered by user context:
- Repositories: User must be creator OR collaborator
- Drafts: User must own the draft
- Audit logs: User can only see their own

### Tech Stack Decisions

| Component | Choice | Why |
|-----------|--------|-----|
| Framework | Next.js 15 | Unified full-stack, App Router, RSC |
| API | tRPC v11 | End-to-end type safety, no codegen |
| Database | PostgreSQL | ACID compliance, multi-tenancy |
| ORM | Prisma | Type-safe, modern, great DX |
| Styling | TailwindCSS | Utility-first, fast, customizable |
| UI | Shadcn UI | Copy-paste, full control, Radix primitives |
| Auth | NextAuth.js | GitHub OAuth, session management |
| Monorepo | Turborepo | Remote caching, fast builds |
| Package Manager | pnpm | Fast, efficient, workspace support |

---

## Useful Commands

### Development
```bash
pnpm dev              # Start dev server
pnpm build            # Build for production
pnpm lint             # Lint all packages
pnpm typecheck        # Type-check all packages
```

### Database
```bash
pnpm db:migrate       # Run migrations
pnpm db:push          # Push schema changes
pnpm db:studio        # Open Prisma Studio
pnpm db:seed          # Seed dev data (to be implemented)
```

### Docker
```bash
docker compose up -d      # Start services
docker compose down       # Stop services
docker compose logs -f    # View logs
```

---

## Environment Variables

See [.env.example](.env.example) for all required variables.

**Critical Variables:**
- `DATABASE_URL` - PostgreSQL connection
- `NEXTAUTH_SECRET` - Session encryption
- `NEXTAUTH_URL` - App URL
- `GITHUB_CLIENT_ID` - OAuth client ID
- `GITHUB_CLIENT_SECRET` - OAuth secret
- `ENCRYPTION_KEY` - Token encryption

---

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Database Connection Issues
```bash
# Check if PostgreSQL is running
docker compose ps

# Restart services
docker compose restart postgres
```

### Node Modules Issues
```bash
# Clean install
pnpm clean
pnpm install
```

---

## Documentation

- **Implementation Plan**: [~/.claude/plans/expressive-humming-toast.md](.claude/plans/expressive-humming-toast.md)
- **README**: [README.md](README.md)
- **This Setup Guide**: [SETUP.md](SETUP.md)

---

## Status: Phase 0 Complete ✅

All Phase 0 tasks have been completed successfully. The project foundation is ready for Phase 1 implementation.

**Next Action**: Follow "Required Before Starting Dev Server" steps above, then begin Phase 1: GitHub Integration.
