import NextAuth from 'next-auth';
import GitHub from 'next-auth/providers/github';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { db } from '@github-notifier/db';
import crypto from 'crypto';

// Encryption helper for tokens
function encryptToken(token: string): string {
  if (!process.env.ENCRYPTION_KEY) {
    console.warn('ENCRYPTION_KEY not set, tokens will not be encrypted');
    return token;
  }
  const algorithm = 'aes-256-gcm';
  const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db) as any,
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: 'read:user user:email repo read:org',
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'github' && profile) {
        // Update user with GitHub data
        await db.user.update({
          where: { id: user.id! },
          data: {
            githubId: (profile as any).id,
            username: (profile as any).login,
            image: (profile as any).avatar_url,
            // Store encrypted tokens
            accessToken: account.access_token
              ? encryptToken(account.access_token)
              : null,
            refreshToken: account.refresh_token
              ? encryptToken(account.refresh_token)
              : null,
          },
        });
      }
      return true;
    },
    async session({ session, user }) {
      if (session.user && user) {
        session.user.id = user.id;
        // Add custom fields to session
        const dbUser = await db.user.findUnique({
          where: { id: user.id },
          select: {
            githubId: true,
            username: true,
            emailQuotaLimit: true,
            emailQuotaUsed: true,
            subscriptionTier: true,
          },
        });
        if (dbUser) {
          (session.user as any).githubId = dbUser.githubId;
          (session.user as any).username = dbUser.username;
          (session.user as any).emailQuotaLimit = dbUser.emailQuotaLimit;
          (session.user as any).emailQuotaUsed = dbUser.emailQuotaUsed;
          (session.user as any).subscriptionTier = dbUser.subscriptionTier;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'database',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
});
