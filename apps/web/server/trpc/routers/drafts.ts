import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';

export const draftsRouter = router({
  // List drafts
  list: protectedProcedure
    .input(
      z.object({
        status: z.enum(['PENDING_REVIEW', 'APPROVED', 'SENT', 'FAILED']).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      return await ctx.db.emailDraft.findMany({
        where: {
          userId: ctx.user.id,
          ...(input.status && { status: input.status }),
        },
        include: {
          issue: true,
          repository: true,
          recipients: {
            where: { selected: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    }),
});
