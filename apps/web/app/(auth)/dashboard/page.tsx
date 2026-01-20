import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import Link from 'next/link';

export default async function DashboardPage() {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {session.user?.name || session.user?.email}!
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-medium text-muted-foreground">
            Email Quota
          </h3>
          <p className="mt-2 text-3xl font-semibold">
            {(session.user as any)?.emailQuotaUsed || 0} /{' '}
            {(session.user as any)?.emailQuotaLimit || 100}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Emails sent this month
          </p>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-medium text-muted-foreground">
            Repositories
          </h3>
          <p className="mt-2 text-3xl font-semibold">0</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Connected repositories
          </p>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-medium text-muted-foreground">
            Subscription
          </h3>
          <p className="mt-2 text-3xl font-semibold">
            {(session.user as any)?.subscriptionTier || 'FREE'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Current plan</p>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-8 text-center">
        <h2 className="text-xl font-semibold">Get Started</h2>
        <p className="mt-2 text-muted-foreground">
          Add your first repository to start sending email notifications
        </p>
        <Link href="/repositories">
          <button className="mt-4 rounded-md bg-primary px-6 py-2 text-primary-foreground transition-colors hover:bg-primary/90">
            Add Repository
          </button>
        </Link>
      </div>
    </div>
  );
}
