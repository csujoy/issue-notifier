# GitHub Issue Notifier

A multi-tenant B2B SaaS application that allows users to send personalized emails to participants when GitHub issues are resolved.

## Features

- 🔐 **Multi-tenant Architecture** - Each user is an independent tenant with isolated data
- 🎫 **GitHub Integration** - OAuth authentication + optional webhooks for real-time updates
- 👥 **Collaborative Access** - Invite team members with role-based permissions (OWNER/ADMIN/MEMBER/VIEWER)
- 📧 **Email Management** - Auto-generate drafts when issues close, review and send to participants
- 📊 **Engagement Scoring** - Track participant engagement (creator, commenters, reactors)
- 🎨 **Dark Mode** - Polished UI with night mode for developers
- 💳 **Subscription Tiers** - Email quotas with upgrade path (FREE/STARTER/PRO/UNLIMITED)
- 🔒 **GDPR Compliant** - Consent tracking, data export/delete, one-click unsubscribe

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TailwindCSS, Shadcn UI
- **Backend**: Next.js API Routes, tRPC v11, Prisma ORM
- **Database**: PostgreSQL
- **Cache/Queue**: Redis, BullMQ
- **Email**: Mailgun (primary), AWS SES (fallback)
- **Auth**: NextAuth.js with GitHub OAuth
- **Monorepo**: Turborepo + pnpm workspaces

## Project Structure

```
github-issue-notifier/
├── apps/
│   └── web/                    # Next.js application
│       ├── app/                # App Router pages
│       ├── server/             # tRPC routers & services
│       └── lib/                # Utilities
├── packages/
│   ├── db/                     # Prisma schema & client
│   ├── email-templates/        # React Email templates
│   ├── github-client/          # GitHub API wrapper
│   └── shared/                 # Shared types & utils
└── workers/
    └── job-processor/          # BullMQ background jobs
```

## Getting Started

### Prerequisites

- Node.js 20+ (LTS)
- pnpm 10+
- Docker & Docker Compose (for local development)
- GitHub account (for OAuth)

### Installation

1. **Clone the repository**

```bash
git clone <your-repo-url>
cd github-issue-notifier
```

2. **Install dependencies**

```bash
pnpm install
```

3. **Start local services (PostgreSQL, Redis, Mailhog)**

```bash
docker compose up -d
```

4. **Set up environment variables**

Copy the example env file and fill in your values:

```bash
cp .env.example apps/web/.env.local
```

Required environment variables:
- `DATABASE_URL` - PostgreSQL connection string (already set for local dev)
- `NEXTAUTH_SECRET` - Generate with: `openssl rand -base64 32`
- `GITHUB_CLIENT_ID` - From GitHub OAuth App
- `GITHUB_CLIENT_SECRET` - From GitHub OAuth App

5. **Run database migrations**

```bash
pnpm db:migrate
```

6. **Start the development server**

```bash
pnpm dev
```

The app will be available at [http://localhost:3000](http://localhost:3000)

### Development Services

- **Web App**: http://localhost:3000
- **Mailhog UI** (email testing): http://localhost:8025
- **Prisma Studio** (database GUI): `pnpm db:studio`

## Multi-Tenant Architecture

This application implements a **shared database, logical isolation** multi-tenant model:

### Data Isolation

- **Row-Level Security**: All queries automatically filtered by userId
- **Prisma Middleware**: Automatic tenant context injection
- **Separate Quotas**: Each tenant has independent email limits
- **Audit Logging**: All actions tracked per tenant

### Tenant Access Model

1. **Any user with GitHub read access** can add repositories
2. **Repository creator** becomes the OWNER
3. **Invite collaborators** with roles:
   - **OWNER**: Full control, manage collaborators
   - **ADMIN**: Send emails, manage settings
   - **MEMBER**: Create drafts, needs approval
   - **VIEWER**: Read-only access

### Email Quota System

| Tier | Monthly Emails | Price | Features |
|------|----------------|-------|----------|
| FREE | 100 | $0 | Basic features |
| STARTER | 1,000 | $9/mo | Priority support |
| PRO | 10,000 | $29/mo | Team features, API access |
| UNLIMITED | Unlimited | $99/mo | White-label, dedicated support |

## GitHub Integration

### Authentication

- **Primary**: GitHub OAuth (all users, read access sufficient)
- **Optional**: GitHub App webhooks (for repo admins only)
- **Fallback**: API polling every 15 minutes for non-admins

### Required Scopes

```yaml
user: read:user, user:email
repo: Read repositories (public + private)
org: read:org (for email lookup)
```

## Available Scripts

### Root Commands

- `pnpm dev` - Start all services in development mode
- `pnpm build` - Build all packages for production
- `pnpm test` - Run tests across all packages
- `pnpm lint` - Lint all packages
- `pnpm typecheck` - Type-check all packages

### Database Commands

- `pnpm db:migrate` - Run Prisma migrations
- `pnpm db:push` - Push schema changes without migrations
- `pnpm db:studio` - Open Prisma Studio
- `pnpm db:seed` - Seed development data

## Development Roadmap

### Phase 0: Foundation ✅
- [x] Turborepo monorepo setup
- [x] Next.js 15 with App Router
- [x] Prisma with multi-tenant schema
- [x] tRPC with tenant-scoped context
- [x] Docker Compose for local services
- [x] Tenant filtering middleware

### Phase 1: GitHub Integration ✅ (In Progress)
- [x] GitHub OAuth integration
- [x] GitHub API client wrapper
- [x] Repository management UI
- [x] tRPC GitHub router
- [ ] Webhook handler
- [ ] Issue sync service
- [ ] Participant extraction

### Phase 2: Core Application
- [ ] Dashboard UI
- [ ] Issue browser
- [ ] Settings pages
- [ ] Real-time updates

### Phase 3: Email System
- [ ] React Email templates
- [ ] Draft generation service
- [ ] Recipient selector UI
- [ ] Mailgun integration
- [ ] BullMQ job queue

### Phase 4: Compliance & Analytics
- [ ] One-click unsubscribe
- [ ] GDPR export/delete
- [ ] Consent tracking
- [ ] Analytics dashboard

### Phase 5: Billing
- [ ] Stripe integration
- [ ] Subscription tiers
- [ ] Quota enforcement

### Phase 6: Production
- [ ] Security audit
- [ ] Performance optimization
- [ ] Load testing
- [ ] Launch

## License

Private - All Rights Reserved

## Support

For questions or issues, please open a GitHub issue.
