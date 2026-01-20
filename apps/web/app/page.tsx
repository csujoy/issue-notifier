import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import Link from 'next/link';

export default async function Home() {
  const session = await auth();

  // Redirect to repositories if already logged in
  if (session) {
    redirect('/repositories');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="absolute right-8 top-8">
        <ThemeToggle />
      </div>
      <main className="flex flex-col items-center gap-8">
        <h1 className="text-4xl font-semibold">
          GitHub Issue Notifier
        </h1>
        <p className="text-lg text-muted-foreground">
          Send personalized emails when GitHub issues are resolved
        </p>
        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <p className="mb-4 text-sm">
            Multi-tenant B2B SaaS for notifying issue participants when their issues are fixed
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Get Started
          </Link>
        </div>
      </main>
    </div>
  );
}
