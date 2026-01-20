# Quick Start Guide

## Phase 0: Foundation ✅ COMPLETE

Your multi-tenant GitHub Issue Notifier is now set up with:

- ✅ Turborepo monorepo with pnpm
- ✅ Next.js 15 with App Router
- ✅ Prisma with complete multi-tenant schema
- ✅ tRPC with tenant-scoped context
- ✅ Docker Compose (Postgres, Redis, Mailhog)
- ✅ Dark mode with next-themes
- ✅ ESLint, Prettier, TypeScript strict mode
- ✅ Automatic tenant filtering middleware

## Start Developing (3 Steps)

### 1. Install Docker Desktop

Download and install Docker Desktop:
- **Mac**: https://docs.docker.com/desktop/install/mac-install/
- **Windows**: https://docs.docker.com/desktop/install/windows-install/
- **Linux**: https://docs.docker.com/desktop/install/linux-install/

### 2. Start Services & Migrate Database

```bash
# Start PostgreSQL, Redis, and Mailhog
docker compose up -d

# Run database migrations
pnpm db:migrate
```

### 3. Start Development Server

```bash
pnpm dev
```

Visit: http://localhost:3000

**You'll see:**
- A landing page with "GitHub Issue Notifier"
- A theme toggle button (top-right) to test dark mode
- Clean UI with GitHub-inspired colors

## Optional: Setup GitHub OAuth (for authentication)

To enable GitHub login:

1. **Create GitHub OAuth App**
   - Go to: https://github.com/settings/developers
   - Click "New OAuth App"
   - **Application name**: GitHub Issue Notifier (Dev)
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
   - Click "Register application"

2. **Copy Credentials**
   - Copy **Client ID**
   - Generate and copy **Client Secret**

3. **Update Environment Variables**

   Edit `apps/web/.env.local`:
   ```bash
   GITHUB_CLIENT_ID="your_client_id_here"
   GITHUB_CLIENT_SECRET="your_client_secret_here"
   ```

4. **Generate Secrets**
   ```bash
   # Generate NextAuth secret
   openssl rand -base64 32

   # Generate encryption key
   openssl rand -hex 32
   ```

   Add to `apps/web/.env.local`:
   ```bash
   NEXTAUTH_SECRET="output_from_first_command"
   ENCRYPTION_KEY="output_from_second_command"
   ```

5. **Restart Dev Server**
   ```bash
   pnpm dev
   ```

## Testing Email System (Local)

Mailhog captures all emails sent during development:

- **Web UI**: http://localhost:8025
- **SMTP**: localhost:1025

No emails leave your machine - perfect for testing!

## Database Management

```bash
# Open Prisma Studio (visual database editor)
pnpm db:studio
# Then visit: http://localhost:5555

# View database in terminal
docker exec -it github-notifier-postgres psql -U postgres -d github_notifier_dev
```

## Useful Development Commands

```bash
# Start dev server (all packages)
pnpm dev

# Type-check everything
pnpm typecheck

# Lint everything
pnpm lint

# Build for production
pnpm build

# Clean everything
pnpm clean && pnpm install
```

## Project Structure

```
github-issue-notifier/
├── apps/
│   └── web/                # Next.js app (http://localhost:3000)
│       ├── app/            # Pages (App Router)
│       ├── components/     # React components
│       ├── server/         # tRPC routers, services
│       └── lib/            # Utilities
├── packages/
│   ├── db/                 # Prisma (database)
│   ├── shared/             # Shared utilities
│   ├── email-templates/    # React Email (coming soon)
│   └── github-client/      # GitHub API wrapper (coming soon)
└── workers/
    └── job-processor/      # BullMQ jobs (coming soon)
```

## What's Next?

See [SETUP.md](SETUP.md) for complete setup guide.

**Phase 1 - GitHub Integration** (next steps):
1. GitHub App setup
2. Webhook handlers
3. Issue sync service
4. Participant extraction
5. Repository management UI

## Common Issues

**Port 3000 already in use:**
```bash
lsof -ti:3000 | xargs kill -9
pnpm dev
```

**Database connection error:**
```bash
docker compose restart postgres
pnpm db:push
```

**Node modules out of sync:**
```bash
pnpm clean
pnpm install
```

## Need Help?

- **Setup Guide**: [SETUP.md](SETUP.md)
- **Full README**: [README.md](README.md)
- **Implementation Plan**: See plan file in `.claude/plans/`

---

**Status**: Phase 0 Foundation ✅ Complete - Ready for Phase 1!
