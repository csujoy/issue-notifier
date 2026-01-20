import { router } from './trpc';
import { githubRouter } from './routers/github';
import { issuesRouter } from './routers/issues';
import { draftsRouter } from './routers/drafts';
import { settingsRouter } from './routers/settings';

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = router({
  github: githubRouter,
  issues: issuesRouter,
  drafts: draftsRouter,
  settings: settingsRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
