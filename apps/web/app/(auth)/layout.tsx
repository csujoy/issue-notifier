import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import Link from 'next/link';
import {
  Home,
  GitBranch,
  Mail,
  Settings,
  LogOut,
  Github,
} from 'lucide-react';

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card">
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="border-b p-6">
            <h1 className="text-xl font-semibold">Issue Notifier</h1>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 p-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent"
            >
              <Home className="h-4 w-4" />
              Dashboard
            </Link>
            <Link
              href="/repositories"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent"
            >
              <GitBranch className="h-4 w-4" />
              Repositories
            </Link>
            <Link
              href="/drafts"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent"
            >
              <Mail className="h-4 w-4" />
              Email Drafts
            </Link>
            <Link
              href="/settings"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent"
            >
              <Settings className="h-4 w-4" />
              Settings
            </Link>
          </nav>

          {/* User Info */}
          <div className="border-t p-4">
            <div className="flex items-center gap-3">
              {session.user?.image && (
                <img
                  src={session.user.image}
                  alt={session.user.name || 'User'}
                  className="h-10 w-10 rounded-full"
                />
              )}
              <div className="flex-1 overflow-hidden">
                <p className="truncate text-sm font-medium">
                  {session.user?.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {(session.user as any)?.username
                    ? `@${(session.user as any).username}`
                    : session.user?.email}
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <a
                href={`https://github.com/${(session.user as any)?.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors hover:bg-accent"
              >
                <Github className="h-3 w-3" />
                Profile
              </a>
              <Link
                href="/api/auth/signout"
                className="flex-1 flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors hover:bg-destructive hover:text-destructive-foreground"
              >
                <LogOut className="h-3 w-3" />
                Sign Out
              </Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1">
        {/* Header */}
        <header className="border-b">
          <div className="flex h-16 items-center justify-between px-8">
            <div></div>
            <ThemeToggle />
          </div>
        </header>

        {/* Page Content */}
        <main className="p-8">{children}</main>
      </div>
    </div>
  );
}
