'use client';

import { signIn } from 'next-auth/react';
import { Github } from 'lucide-react';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-semibold">GitHub Issue Notifier</h1>
          <p className="mt-2 text-muted-foreground">
            Send personalized emails when issues are resolved
          </p>
        </div>

        <div className="rounded-lg border bg-card p-8 text-card-foreground shadow-sm">
          <h2 className="mb-6 text-2xl font-semibold">Sign in</h2>

          <button
            onClick={() => signIn('github', { callbackUrl: '/repositories' })}
            className="flex w-full items-center justify-center gap-3 rounded-md bg-primary px-4 py-3 text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Github className="h-5 w-5" />
            Continue with GitHub
          </button>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            By signing in, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>

        <div className="text-center text-sm text-muted-foreground">
          <p>✨ Free tier: 100 emails/month</p>
          <p className="mt-1">No credit card required</p>
        </div>
      </div>
    </div>
  );
}
