import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';

export const issuesRouter = router({
  // List issues for a repository
  list: protectedProcedure
    .input(
      z.object({
        repositoryId: z.string(),
        status: z.enum(['OPEN', 'CLOSED']).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      return await ctx.db.issue.findMany({
        where: {
          repositoryId: input.repositoryId,
          ...(input.status && { state: input.status }),
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      });
    }),
});
