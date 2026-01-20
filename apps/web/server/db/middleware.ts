import { Prisma } from '@prisma/client';
import { db } from '@github-notifier/db';

/**
 * Multi-tenant middleware for automatic row-level filtering
 *
 * This middleware automatically filters all database queries by the current user's tenant context.
 * It ensures data isolation between tenants by adding userId filters to queries.
 *
 * IMPORTANT: This middleware must be registered AFTER getting the userId from the current session.
 */

export function enableTenantFiltering(userId: string) {
  // Repository filtering: user must be creator OR collaborator
  db.$use(async (params, next) => {
    if (params.model === 'Repository') {
      if (params.action === 'findMany' || params.action === 'findFirst') {
        if (!params.args) {
          params.args = {};
        }
        if (!params.args.where) {
          params.args.where = {};
        }

        // Add tenant filter
        params.args.where = {
          ...params.args.where,
          OR: [
            { createdByUserId: userId },
            {
              collaborators: {
                some: { userId },
              },
            },
          ],
        };
      }

      // Prevent unauthorized updates/deletes
      if (params.action === 'update' || params.action === 'delete') {
        if (!params.args) {
          params.args = {};
        }
        if (!params.args.where) {
          params.args.where = {};
        }

        // Ensure user has access
        params.args.where = {
          ...params.args.where,
          OR: [
            { createdByUserId: userId },
            {
              collaborators: {
                some: {
                  userId,
                  role: { in: ['OWNER', 'ADMIN'] },
                },
              },
            },
          ],
        };
      }
    }

    // Email drafts filtering: user must own the draft
    if (params.model === 'EmailDraft') {
      if (
        params.action === 'findMany' ||
        params.action === 'findFirst' ||
        params.action === 'update' ||
        params.action === 'delete'
      ) {
        if (!params.args) {
          params.args = {};
        }
        if (!params.args.where) {
          params.args.where = {};
        }

        // Add tenant filter
        params.args.where = {
          ...params.args.where,
          userId,
        };
      }
    }

    // Audit logs filtering: user can only see their own logs
    if (params.model === 'AuditLog') {
      if (params.action === 'findMany' || params.action === 'findFirst') {
        if (!params.args) {
          params.args = {};
        }
        if (!params.args.where) {
          params.args.where = {};
        }

        // Add tenant filter
        params.args.where = {
          ...params.args.where,
          userId,
        };
      }
    }

    return next(params);
  });
}

/**
 * Helper function to safely access tenant-filtered data
 *
 * Usage:
 * ```ts
 * const repo = await withTenantContext(userId, async () => {
 *   return await db.repository.findFirst({
 *     where: { id: repoId }
 *   });
 * });
 * ```
 */
export async function withTenantContext<T>(
  userId: string,
  callback: () => Promise<T>
): Promise<T> {
  enableTenantFiltering(userId);
  return await callback();
}
