import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { GitHubClient } from '@github-notifier/github-client';
import crypto from 'crypto';

// Decrypt token helper
function decryptToken(encryptedToken: string): string {
  if (!process.env.ENCRYPTION_KEY) {
    return encryptedToken;
  }
  const algorithm = 'aes-256-gcm';
  const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
  const buffer = Buffer.from(encryptedToken, 'base64');
  const iv = buffer.subarray(0, 16);
  const authTag = buffer.subarray(16, 32);
  const encrypted = buffer.subarray(32);
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export const githubRouter = router({
  // List user's repositories from database
  listRepos: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db.repository.findMany({
      where: {
        OR: [
          { createdByUserId: ctx.user.id },
          {
            collaborators: {
              some: { userId: ctx.user.id },
            },
          },
        ],
      },
      include: {
        collaborators: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                image: true,
              },
            },
          },
        },
        _count: {
          select: {
            issues: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }),

  // List repositories from GitHub API
  listGitHubRepos: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.user.id },
      select: { accessToken: true },
    });

    if (!user?.accessToken) {
      throw new Error('No GitHub access token found');
    }

    const token = decryptToken(user.accessToken);
    const client = new GitHubClient(token);

    const repos = await client.listRepositories({
      perPage: 100,
      sort: 'updated',
    });

    return repos;
  }),

  // Add repository
  addRepo: protectedProcedure
    .input(
      z.object({
        owner: z.string(),
        name: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { owner, name } = input;
      const fullName = `${owner}/${name}`;

      // Check if repo already exists
      const existing = await ctx.db.repository.findUnique({
        where: {
          owner_name: {
            owner,
            name,
          },
        },
      });

      if (existing) {
        // Check if user has access
        const hasAccess = await ctx.db.repository.findFirst({
          where: {
            id: existing.id,
            OR: [
              { createdByUserId: ctx.user.id },
              {
                collaborators: {
                  some: { userId: ctx.user.id },
                },
              },
            ],
          },
        });

        if (hasAccess) {
          throw new Error('You already have access to this repository');
        }

        // Add as collaborator
        await ctx.db.repositoryCollaborator.create({
          data: {
            repositoryId: existing.id,
            userId: ctx.user.id,
            role: 'ADMIN',
          },
        });

        return existing;
      }

      // Get user's GitHub token
      const user = await ctx.db.user.findUnique({
        where: { id: ctx.user.id },
        select: { accessToken: true },
      });

      if (!user?.accessToken) {
        throw new Error('No GitHub access token found');
      }

      const token = decryptToken(user.accessToken);
      const client = new GitHubClient(token);

      // Fetch repo from GitHub
      const githubRepo = await client.getRepository(owner, name);

      // Create repository in database
      const repository = await ctx.db.repository.create({
        data: {
          githubId: githubRepo.id,
          owner: githubRepo.owner.login,
          name: githubRepo.name,
          fullName: githubRepo.full_name,
          createdByUserId: ctx.user.id,
          syncStatus: 'PENDING',
        },
      });

      // Create default settings
      await ctx.db.repositorySettings.create({
        data: {
          repositoryId: repository.id,
        },
      });

      // Create audit log
      await ctx.db.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: 'repository.added',
          resource: 'repository',
          resourceId: repository.id,
          metadata: {
            owner,
            name,
            fullName: githubRepo.full_name,
          },
        },
      });

      return repository;
    }),

  // Remove repository
  removeRepo: protectedProcedure
    .input(z.object({ repositoryId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Check if user is owner
      const repo = await ctx.db.repository.findFirst({
        where: {
          id: input.repositoryId,
          createdByUserId: ctx.user.id,
        },
      });

      if (!repo) {
        throw new Error('Repository not found or you do not have permission');
      }

      // Delete repository (cascades to all related data)
      await ctx.db.repository.delete({
        where: { id: input.repositoryId },
      });

      // Audit log
      await ctx.db.auditLog.create({
        data: {
          userId: ctx.user.id,
          action: 'repository.removed',
          resource: 'repository',
          resourceId: input.repositoryId,
        },
      });

      return { success: true };
    }),
});
